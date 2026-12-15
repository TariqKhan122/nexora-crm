import { ForbiddenError, NotFoundError, ValidationError } from "@/lib/api/errors";
import { assertActiveUser, assertRecordAccess, type AuthenticatedUser } from "@/lib/permissions/rbac";
import { createActivitySchema, listActivitiesQuerySchema } from "@/lib/validations/crm";
import { activityRepository } from "@/repositories/activity.repo";
import { contactRepository } from "@/repositories/contact.repo";
import { dealRepository } from "@/repositories/deal.repo";
import { leadRepository } from "@/repositories/lead.repo";

async function validateActivityTarget(actor: AuthenticatedUser, links: { leadId?: string | null; contactId?: string | null; dealId?: string | null }, allowArchived = false) {
  if (links.leadId) {
    const lead = await leadRepository.findRawById(links.leadId);
    if (!lead) throw new NotFoundError("Selected lead was not found.");
    assertRecordAccess(actor, lead.assignedToId, "lead");
    if (lead.archivedAt && !allowArchived) throw new ValidationError("Cannot add an activity to an archived lead.");
  }
  if (links.contactId) {
    const contact = await contactRepository.findByIdForActor(links.contactId, actor);
    if (!contact) {
      if (await contactRepository.existsById(links.contactId)) throw new ForbiddenError("You do not have access to the selected contact.");
      throw new NotFoundError("Selected contact was not found.");
    }
    if (contact.archivedAt && !allowArchived) throw new ValidationError("Cannot add an activity to an archived contact.");
  }
  if (links.dealId) {
    const deal = await dealRepository.findByIdForActor(links.dealId, actor);
    if (!deal) {
      if (await dealRepository.existsById(links.dealId)) throw new ForbiddenError("You do not have access to the selected deal.");
      throw new NotFoundError("Selected deal was not found.");
    }
    if (deal.archivedAt && !allowArchived) throw new ValidationError("Cannot add an activity to an archived deal.");
  }
}

async function sanitizeActivity<T extends {
  id: string; leadId: string | null; contactId: string | null; dealId: string | null;
  lead: { id: string; assignedToId: string | null } | null;
  contact: { id: string } | null;
  deal: { id: string; assignedToId: string } | null;
}>(item: T, actor: AuthenticatedUser) {
  const contactVisible = item.contact ? await contactRepository.canAccessById(item.contact.id, actor) : false;
  const leadVisible = item.lead && (actor.role === "ADMIN" || item.lead.assignedToId === actor.id);
  const dealVisible = item.deal && (actor.role === "ADMIN" || item.deal.assignedToId === actor.id);
  return {
    ...item,
    lead: leadVisible ? item.lead : null,
    contact: contactVisible ? item.contact : null,
    deal: dealVisible ? item.deal : null,
    leadId: leadVisible ? item.lead?.id ?? null : null,
    contactId: contactVisible ? item.contact?.id ?? null : null,
    dealId: dealVisible ? item.deal?.id ?? null : null,
  };
}

export const activityService = {
  async listActivities(actor: AuthenticatedUser, rawQuery: Record<string, unknown>) {
    assertActiveUser(actor);
    const query = listActivitiesQuerySchema.parse(rawQuery);
    const filter = {
      ...(query.leadId ? { leadId: query.leadId } : {}),
      ...(query.contactId ? { contactId: query.contactId } : {}),
      ...(query.dealId ? { dealId: query.dealId } : {}),
    };
    await validateActivityTarget(actor, filter, true);
    const result = await activityRepository.list(actor, {
      ...filter,
      page: query.page,
      pageSize: query.pageSize,
    });
    return {
      items: await Promise.all(result.items.map((item) => sanitizeActivity(item, actor))),
      pagination: { page: query.page, pageSize: query.pageSize, total: result.total, totalPages: Math.max(1, Math.ceil(result.total / query.pageSize)) },
    };
  },

  async createActivity(actor: AuthenticatedUser, payload: unknown) {
    assertActiveUser(actor);
    const input = createActivitySchema.parse(payload);
    await validateActivityTarget(actor, input);
    const activity = await activityRepository.create({
      type: input.type,
      content: input.content,
      createdById: actor.id,
      leadId: input.leadId ?? null,
      contactId: input.contactId ?? null,
      dealId: input.dealId ?? null,
    });
    return sanitizeActivity(activity, actor);
  },
};
