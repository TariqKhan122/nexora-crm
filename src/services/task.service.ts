import { ForbiddenError, NotFoundError, ValidationError } from "@/lib/api/errors";
import { assertActiveUser, assertRecordAccess, type AuthenticatedUser } from "@/lib/permissions/rbac";
import { createTaskSchema, idParamSchema, listTasksQuerySchema, updateTaskSchema, updateTaskStatusSchema } from "@/lib/validations/crm";
import { contactRepository } from "@/repositories/contact.repo";
import { dealRepository } from "@/repositories/deal.repo";
import { leadRepository } from "@/repositories/lead.repo";
import { taskRepository } from "@/repositories/task.repo";
import { userRepository } from "@/repositories/user.repo";

async function resolveTaskOwner(actor: AuthenticatedUser, ownerId?: string | null) {
  if (ownerId === null) throw new ValidationError("A task must have an assigned user.");
  if (actor.role === "SALES_REP") {
    if (ownerId !== undefined && ownerId !== actor.id) {
      throw new ForbiddenError("Sales representatives cannot assign tasks to another user.");
    }
    return actor;
  }
  const user = ownerId ? await userRepository.findSafeById(ownerId) : actor;
  if (!user) throw new NotFoundError("Assigned user was not found.");
  if (!user.isActive) throw new ValidationError("Cannot assign a task to a deactivated user.");
  return user;
}

type TaskLinks = { leadId?: string | null; contactId?: string | null; dealId?: string | null };

async function validateTaskLinks(owner: AuthenticatedUser, links: TaskLinks) {
  const ids = [links.leadId, links.contactId, links.dealId].filter(Boolean);
  if (ids.length > 1) throw new ValidationError("A task can be linked to only one lead, contact, or deal.");

  if (links.leadId) {
    const lead = await leadRepository.findRawById(links.leadId);
    if (!lead) throw new NotFoundError("Selected lead was not found.");
    assertRecordAccess(owner, lead.assignedToId, "lead");
    if (lead.archivedAt) throw new ValidationError("Cannot link a task to an archived lead.");
  }
  if (links.contactId) {
    const contact = await contactRepository.findByIdForActor(links.contactId, owner);
    if (!contact) {
      if (await contactRepository.existsById(links.contactId)) throw new ForbiddenError("You do not have access to the selected contact.");
      throw new NotFoundError("Selected contact was not found.");
    }
    if (contact.archivedAt) throw new ValidationError("Cannot link a task to an archived contact.");
  }
  if (links.dealId) {
    const deal = await dealRepository.findByIdForActor(links.dealId, owner);
    if (!deal) {
      if (await dealRepository.existsById(links.dealId)) throw new ForbiddenError("You do not have access to the selected deal.");
      throw new NotFoundError("Selected deal was not found.");
    }
    if (deal.archivedAt) throw new ValidationError("Cannot link a task to an archived deal.");
  }
}

async function sanitizeTask<T extends {
  lead: { id: string; assignedToId: string | null } | null;
  contact: { id: string } | null;
  deal: { id: string; assignedToId: string } | null;
}>(task: T, actor: AuthenticatedUser) {
  const contactAccessible = task.contact
    ? await contactRepository.canAccessById(task.contact.id, actor)
    : false;
  const leadVisible = task.lead && (actor.role === "ADMIN" || task.lead.assignedToId === actor.id);
  const dealVisible = task.deal && (actor.role === "ADMIN" || task.deal.assignedToId === actor.id);
  return {
    ...task,
    lead: leadVisible ? task.lead : null,
    contact: contactAccessible ? task.contact : null,
    deal: dealVisible ? task.deal : null,
    leadId: leadVisible ? task.lead?.id ?? null : null,
    contactId: contactAccessible ? task.contact?.id ?? null : null,
    dealId: dealVisible ? task.deal?.id ?? null : null,
  };
}

export const taskService = {
  async listTasks(actor: AuthenticatedUser, rawQuery: Record<string, unknown>) {
    assertActiveUser(actor);
    const query = listTasksQuerySchema.parse(rawQuery);
    if (query.ownerId && actor.role === "SALES_REP" && query.ownerId !== actor.id) {
      throw new ForbiddenError("Sales representatives cannot view tasks assigned to another user.");
    }
    const now = new Date();
    const result = await taskRepository.list(actor, {
      search: query.search,
      status: query.status,
      ownerId: query.ownerId,
      dueFrom: query.dueFrom ? new Date(`${query.dueFrom}T00:00:00.000Z`) : undefined,
      dueTo: query.dueTo ? new Date(`${query.dueTo}T23:59:59.999Z`) : undefined,
      bucket: query.bucket,
      now,
      page: query.page,
      pageSize: query.pageSize,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });
    return {
      items: await Promise.all(result.items.map((task) => sanitizeTask(task, actor))),
      pagination: { page: query.page, pageSize: query.pageSize, total: result.total, totalPages: Math.max(1, Math.ceil(result.total / query.pageSize)) },
      summary: { overdue: result.overdueCount, upcoming: result.upcomingCount, now: now.toISOString() },
    };
  },

  async getTaskById(actor: AuthenticatedUser, rawId: string) {
    assertActiveUser(actor);
    const id = idParamSchema.parse(rawId);
    const task = await taskRepository.findByIdForActor(id, actor);
    if (!task) {
      if (await taskRepository.existsById(id)) throw new ForbiddenError("You do not have permission to access this task.");
      throw new NotFoundError("Task not found.");
    }
    return sanitizeTask(task, actor);
  },

  async createTask(actor: AuthenticatedUser, payload: unknown) {
    assertActiveUser(actor);
    const input = createTaskSchema.parse(payload);
    const owner = await resolveTaskOwner(actor, input.assignedToId);
    await validateTaskLinks(owner, input);
    const created = await taskRepository.create({
      title: input.title,
      description: input.description ?? null,
      dueDate: new Date(`${input.dueDate}T23:59:59.999Z`),
      assignedToId: owner.id,
      leadId: input.leadId ?? null,
      contactId: input.contactId ?? null,
      dealId: input.dealId ?? null,
    });
    return sanitizeTask(created, actor);
  },

  async updateTask(actor: AuthenticatedUser, rawId: string, payload: unknown) {
    assertActiveUser(actor);
    const id = idParamSchema.parse(rawId);
    const input = updateTaskSchema.parse(payload);
    const existing = await taskRepository.findForUpdate(id, actor);
    if (!existing) {
      if (await taskRepository.existsById(id)) throw new ForbiddenError("You do not have permission to update this task.");
      throw new NotFoundError("Task not found.");
    }
    const owner = await resolveTaskOwner(actor, input.assignedToId === undefined ? existing.assignedToId : input.assignedToId);
    const ownerChanged = owner.id !== existing.assignedToId;
    const effectiveLinks: TaskLinks = {
          leadId: input.leadId === undefined ? existing.leadId : input.leadId,
          contactId: input.contactId === undefined ? existing.contactId : input.contactId,
          dealId: input.dealId === undefined ? existing.dealId : input.dealId,
        };
    if ([effectiveLinks.leadId, effectiveLinks.contactId, effectiveLinks.dealId].filter(Boolean).length > 1) {
      throw new ValidationError("A task can be linked to only one lead, contact, or deal.");
    }
    const links: TaskLinks = ownerChanged
      ? effectiveLinks
      : {
          ...(input.leadId !== undefined ? { leadId: input.leadId } : {}),
          ...(input.contactId !== undefined ? { contactId: input.contactId } : {}),
          ...(input.dealId !== undefined ? { dealId: input.dealId } : {}),
        };
    await validateTaskLinks(owner, links);
    const updated = await taskRepository.update(id, {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.dueDate !== undefined ? { dueDate: new Date(`${input.dueDate}T23:59:59.999Z`) } : {}),
      ...(input.assignedToId !== undefined ? { assignedToId: owner.id } : {}),
      ...(input.leadId !== undefined ? { leadId: input.leadId } : {}),
      ...(input.contactId !== undefined ? { contactId: input.contactId } : {}),
      ...(input.dealId !== undefined ? { dealId: input.dealId } : {}),
    });
    return sanitizeTask(updated, actor);
  },

  async updateTaskStatus(actor: AuthenticatedUser, rawId: string, payload: unknown) {
    assertActiveUser(actor);
    const id = idParamSchema.parse(rawId);
    const { status } = updateTaskStatusSchema.parse(payload);
    const task = await taskRepository.updateStatus(id, actor, status);
    if (!task) {
      if (await taskRepository.existsById(id)) throw new ForbiddenError("You do not have permission to update this task.");
      throw new NotFoundError("Task not found.");
    }
    return sanitizeTask(task, actor);
  },
};
