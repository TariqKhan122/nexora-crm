import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/lib/api/errors";
import {
  assertActiveUser,
  assertRecordAccess,
  type AuthenticatedUser,
} from "@/lib/permissions/rbac";
import {
  createLeadSchema,
  idParamSchema,
  listLeadsQuerySchema,
  updateLeadSchema,
} from "@/lib/validations/crm";
import { companyRepository } from "@/repositories/company.repo";
import { contactRepository } from "@/repositories/contact.repo";
import { leadRepository } from "@/repositories/lead.repo";
import { userRepository } from "@/repositories/user.repo";

async function validateCompanyLink(
  companyId: string,
  actor: AuthenticatedUser
): Promise<{ id: string; name: string }> {
  const accessible = await companyRepository.findByIdForActor(companyId, actor);
  if (accessible) {
    if (accessible.archivedAt) {
      throw new ValidationError("Cannot link to an archived company.");
    }
    return { id: accessible.id, name: accessible.name };
  }
  const exists = await companyRepository.existsById(companyId);
  if (exists) {
    throw new ForbiddenError("You do not have access to the selected company.");
  }
  throw new NotFoundError("Selected company was not found.");
}

async function validateContactLink(
  contactId: string,
  actor: AuthenticatedUser
): Promise<{ id: string }> {
  const accessible = await contactRepository.findByIdForActor(contactId, actor);
  if (accessible) {
    if (accessible.archivedAt) {
      throw new ValidationError("Cannot link to an archived contact.");
    }
    return { id: accessible.id };
  }
  const exists = await contactRepository.existsById(contactId);
  if (exists) {
    throw new ForbiddenError("You do not have access to the selected contact.");
  }
  throw new NotFoundError("Selected contact was not found.");
}

async function validateOwnerAssignment(assignedToId: string): Promise<string> {
  const owner = await userRepository.findSafeById(assignedToId);
  if (!owner) {
    throw new NotFoundError("Assigned representative not found.");
  }
  if (!owner.isActive) {
    throw new ValidationError(
      "Cannot assign a lead to a deactivated user account."
    );
  }
  return owner.id;
}

export const leadService = {
  async listLeads(actor: AuthenticatedUser, rawQuery: Record<string, unknown>) {
    assertActiveUser(actor);
    const query = listLeadsQuerySchema.parse(rawQuery);

    if (
      actor.role === "SALES_REP" &&
      query.ownerId &&
      query.ownerId !== actor.id
    ) {
      throw new ForbiddenError(
        "Sales representatives cannot view leads assigned to other representatives."
      );
    }

    const includeArchived =
      actor.role === "ADMIN" ? query.includeArchived : false;

    const { items, total } = await leadRepository.list(actor, {
      search: query.search,
      status: query.status,
      source: query.source,
      priority: query.priority,
      ownerId: query.ownerId,
      includeArchived,
      page: query.page,
      pageSize: query.pageSize,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });

    return {
      items,
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
      },
    };
  },

  async getLeadById(actor: AuthenticatedUser, rawId: string) {
    assertActiveUser(actor);
    const id = idParamSchema.parse(rawId);

    const existing = await leadRepository.findRawById(id);
    if (!existing) {
      throw new NotFoundError("Lead not found.");
    }

    assertRecordAccess(actor, existing.assignedToId, "lead");

    const detail = await leadRepository.findDetailById(id, actor);
    if (!detail) {
      throw new NotFoundError("Lead not found.");
    }
    return detail;
  },

  async createLead(actor: AuthenticatedUser, payload: unknown) {
    assertActiveUser(actor);
    const input = createLeadSchema.parse(payload);

    let resolvedOwnerId: string | null = actor.id;
    if (actor.role === "ADMIN") {
      if (input.assignedToId) {
        resolvedOwnerId = await validateOwnerAssignment(input.assignedToId);
      } else {
        resolvedOwnerId = null;
      }
    } else if (input.assignedToId && input.assignedToId !== actor.id) {
      throw new ForbiddenError(
        "Sales representatives cannot assign leads to other users."
      );
    }

    let resolvedCompanyName = input.companyName ?? null;
    if (input.companyId) {
      const company = await validateCompanyLink(input.companyId, actor);
      if (!resolvedCompanyName) {
        resolvedCompanyName = company.name;
      }
    }

    if (input.contactId) {
      await validateContactLink(input.contactId, actor);
    }

    return leadRepository.create({
      fullName: input.fullName,
      email: input.email,
      phone: input.phone ?? null,
      companyName: resolvedCompanyName,
      companyId: input.companyId ?? null,
      contactId: input.contactId ?? null,
      source: input.source,
      status: input.status,
      priority: input.priority,
      notes: input.notes ?? null,
      assignedToId: resolvedOwnerId,
    });
  },

  async updateLead(actor: AuthenticatedUser, rawId: string, payload: unknown) {
    assertActiveUser(actor);
    const id = idParamSchema.parse(rawId);
    const input = updateLeadSchema.parse(payload);

    const existing = await leadRepository.findRawById(id);
    if (!existing) {
      throw new NotFoundError("Lead not found.");
    }

    assertRecordAccess(actor, existing.assignedToId, "lead");

    if (
      actor.role === "SALES_REP" &&
      input.assignedToId !== undefined &&
      input.assignedToId !== actor.id
    ) {
      throw new ForbiddenError(
        "Only administrators can reassign leads to another representative."
      );
    }

    let resolvedOwnerUpdate: string | null | undefined = undefined;
    if (input.assignedToId !== undefined) {
      if (actor.role === "ADMIN") {
        resolvedOwnerUpdate = input.assignedToId
          ? await validateOwnerAssignment(input.assignedToId)
          : null;
      } else {
        resolvedOwnerUpdate = actor.id;
      }
    }

    let companyNameUpdate = input.companyName;
    if (input.companyId) {
      const company = await validateCompanyLink(input.companyId, actor);
      if (companyNameUpdate === undefined) {
        companyNameUpdate = company.name;
      }
    }

    if (input.contactId) {
      await validateContactLink(input.contactId, actor);
    }

    const archivedAtUpdate =
      input.archived === undefined
        ? undefined
        : input.archived
          ? new Date()
          : null;

    const result = await leadRepository.updateWithWorkflow(actor, id, {
      ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
      ...(input.email !== undefined ? { email: input.email } : {}),
      ...(input.phone !== undefined ? { phone: input.phone } : {}),
      ...(companyNameUpdate !== undefined
        ? { companyName: companyNameUpdate }
        : {}),
      ...(input.companyId !== undefined ? { companyId: input.companyId } : {}),
      ...(input.contactId !== undefined ? { contactId: input.contactId } : {}),
      ...(input.source !== undefined ? { source: input.source } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.priority !== undefined ? { priority: input.priority } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
      ...(resolvedOwnerUpdate !== undefined
        ? { assignedToId: resolvedOwnerUpdate }
        : {}),
      ...(archivedAtUpdate !== undefined
        ? { archivedAt: archivedAtUpdate }
        : {}),
    });
    if (!result) {
      const latest = await leadRepository.findRawById(id);
      if (!latest) throw new NotFoundError("Lead not found.");
      assertRecordAccess(actor, latest.assignedToId, "lead");
      throw new ConflictError("The lead changed while it was being updated. Refresh and try again.");
    }
    return result;
  },

  async deleteLead(actor: AuthenticatedUser, rawId: string) {
    assertActiveUser(actor);
    const id = idParamSchema.parse(rawId);

    const existing = await leadRepository.findRawById(id);
    if (!existing) {
      throw new NotFoundError("Lead not found.");
    }

    assertRecordAccess(actor, existing.assignedToId, "lead");

    const deps = await leadRepository.countDependencies(id);
    if (deps.total > 0) {
      throw new ConflictError(
        "Cannot permanently delete a lead with linked deals or tasks. Archive the lead instead."
      );
    }

    await leadRepository.deleteById(id);
    return { deleted: true, id };
  },
};
