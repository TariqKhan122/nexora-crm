import {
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
  createDealSchema,
  idParamSchema,
  listDealsQuerySchema,
  transitionDealStageSchema,
  updateDealSchema,
} from "@/lib/validations/crm";
import { companyRepository } from "@/repositories/company.repo";
import { contactRepository } from "@/repositories/contact.repo";
import { dealRepository } from "@/repositories/deal.repo";
import { leadRepository } from "@/repositories/lead.repo";
import { userRepository } from "@/repositories/user.repo";

async function resolveOwner(actor: AuthenticatedUser, requestedId?: string | null) {
  if (requestedId === null) {
    throw new ValidationError("A deal must have an assigned representative.");
  }
  if (actor.role === "SALES_REP") {
    if (requestedId !== undefined && requestedId !== actor.id) {
      throw new ForbiddenError("Sales representatives cannot assign deals to another user.");
    }
    return actor;
  }

  const ownerId = requestedId || actor.id;
  const owner = await userRepository.findSafeById(ownerId);
  if (!owner) throw new NotFoundError("Assigned representative not found.");
  if (!owner.isActive) throw new ValidationError("Cannot assign a deal to a deactivated user account.");
  return owner;
}

type RelatedIds = {
  leadId?: string | null;
  companyId?: string | null;
  contactId?: string | null;
};

async function validateRelatedRecords(
  owner: AuthenticatedUser,
  links: RelatedIds
) {
  let lead: Awaited<ReturnType<typeof leadRepository.findRawById>> = null;
  let company: Awaited<ReturnType<typeof companyRepository.existsById>> = null;
  let contact: Awaited<ReturnType<typeof contactRepository.existsById>> = null;

  if (links.leadId) {
    lead = await leadRepository.findRawById(links.leadId);
    if (!lead) throw new NotFoundError("Selected lead was not found.");
    assertRecordAccess(owner, lead.assignedToId, "lead");
    if (lead.archivedAt) throw new ValidationError("Cannot link a deal to an archived lead.");
  }

  if (links.companyId) {
    company = await companyRepository.findByIdForActor(links.companyId, owner);
    if (!company) {
      const exists = await companyRepository.existsById(links.companyId);
      if (exists) throw new ForbiddenError("You do not have access to the selected company.");
      throw new NotFoundError("Selected company was not found.");
    }
    if (company.archivedAt) throw new ValidationError("Cannot link a deal to an archived company.");
  }

  if (links.contactId) {
    contact = await contactRepository.findByIdForActor(links.contactId, owner);
    if (!contact) {
      const exists = await contactRepository.existsById(links.contactId);
      if (exists) throw new ForbiddenError("You do not have access to the selected contact.");
      throw new NotFoundError("Selected contact was not found.");
    }
    if (contact.archivedAt) throw new ValidationError("Cannot link a deal to an archived contact.");
  }

  const effectiveCompanyId = links.companyId ?? null;
  if (lead?.companyId && effectiveCompanyId && lead.companyId !== effectiveCompanyId) {
    throw new ValidationError("The selected company does not match the linked lead.");
  }
  if (contact?.companyId && effectiveCompanyId && contact.companyId !== effectiveCompanyId) {
    throw new ValidationError("The selected company does not match the linked contact.");
  }
  if (lead?.contactId && links.contactId && lead.contactId !== links.contactId) {
    throw new ValidationError("The selected contact does not match the linked lead.");
  }
  return { lead, company, contact };
}

async function sanitizeNestedRelationships<T extends {
  lead: { id: string; assignedToId: string | null } | null;
  company: { id: string } | null;
  contact: { id: string } | null;
}>(deal: T, actor: AuthenticatedUser) {
  const [company, contact] = await Promise.all([
    deal.company ? companyRepository.canAccessById(deal.company.id, actor) : false,
    deal.contact ? contactRepository.canAccessById(deal.contact.id, actor) : false,
  ]);
  return {
    ...deal,
    lead:
      deal.lead && (actor.role === "ADMIN" || deal.lead.assignedToId === actor.id)
        ? Object.fromEntries(Object.entries(deal.lead).filter(([key]) => key !== "assignedToId"))
        : null,
    company: company ? deal.company : null,
    contact: contact ? deal.contact : null,
    leadId:
      deal.lead && (actor.role === "ADMIN" || deal.lead.assignedToId === actor.id)
        ? deal.lead.id
        : null,
    companyId: company ? deal.company?.id ?? null : null,
    contactId: contact ? deal.contact?.id ?? null : null,
  };
}

export const dealService = {
  async listDeals(actor: AuthenticatedUser, rawQuery: Record<string, unknown>) {
    assertActiveUser(actor);
    const query = listDealsQuerySchema.parse(rawQuery);
    if (query.expectedCloseFrom && query.expectedCloseTo && query.expectedCloseFrom > query.expectedCloseTo) {
      throw new ValidationError("Expected close date range is invalid.");
    }
    if (actor.role === "SALES_REP" && query.ownerId && query.ownerId !== actor.id) {
      throw new ForbiddenError("Sales representatives cannot view deals assigned to another representative.");
    }
    const { items, total } = await dealRepository.list(actor, {
      search: query.search,
      stage: query.stage,
      ownerId: query.ownerId,
      companyId: query.companyId,
      leadId: query.leadId,
      expectedCloseFrom: query.expectedCloseFrom ? new Date(`${query.expectedCloseFrom}T00:00:00.000Z`) : undefined,
      expectedCloseTo: query.expectedCloseTo ? new Date(`${query.expectedCloseTo}T23:59:59.999Z`) : undefined,
      includeArchived: actor.role === "ADMIN" && query.includeArchived,
      page: query.page,
      pageSize: query.pageSize,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });
    return {
      items: await Promise.all(items.map((deal) => sanitizeNestedRelationships(deal, actor))),
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
      },
    };
  },

  async getDealById(actor: AuthenticatedUser, rawId: string) {
    assertActiveUser(actor);
    const id = idParamSchema.parse(rawId);
    const deal = await dealRepository.findByIdForActor(id, actor);
    if (!deal) {
      if (await dealRepository.existsById(id)) {
        throw new ForbiddenError("You do not have permission to access this deal.");
      }
      throw new NotFoundError("Deal not found.");
    }
    return sanitizeNestedRelationships(deal, actor);
  },

  async createDeal(actor: AuthenticatedUser, payload: unknown) {
    assertActiveUser(actor);
    const input = createDealSchema.parse(payload);
    const owner = await resolveOwner(actor, input.assignedToId);
    await validateRelatedRecords(owner, input);
    const date = input.expectedCloseDate ? new Date(`${input.expectedCloseDate}T00:00:00.000Z`) : null;
    const created = await dealRepository.create({
      title: input.title,
      estimatedValue: input.estimatedValue,
      expectedCloseDate: date,
      stage: input.stage,
      assignedToId: owner.id,
      leadId: input.leadId ?? null,
      companyId: input.companyId ?? null,
      contactId: input.contactId ?? null,
      actorId: actor.id,
    });
    return sanitizeNestedRelationships(created, actor);
  },

  async updateDeal(actor: AuthenticatedUser, rawId: string, payload: unknown) {
    assertActiveUser(actor);
    const id = idParamSchema.parse(rawId);
    const input = updateDealSchema.parse(payload);
    const existing = await dealRepository.findForUpdate(id, actor);
    if (!existing) {
      if (await dealRepository.existsById(id)) {
        throw new ForbiddenError("You do not have permission to update this deal.");
      }
      throw new NotFoundError("Deal not found.");
    }

    const owner = await resolveOwner(actor, input.assignedToId === undefined ? existing.assignedToId : input.assignedToId);
    const ownerChanged = owner.id !== existing.assignedToId;
    const links = ownerChanged
      ? {
          leadId: input.leadId === undefined ? existing.leadId : input.leadId,
          companyId: input.companyId === undefined ? existing.companyId : input.companyId,
          contactId: input.contactId === undefined ? existing.contactId : input.contactId,
        }
      : {
          ...(input.leadId !== undefined ? { leadId: input.leadId } : {}),
          ...(input.companyId !== undefined ? { companyId: input.companyId } : {}),
          ...(input.contactId !== undefined ? { contactId: input.contactId } : {}),
        };
    await validateRelatedRecords(owner, links);

    const updated = await dealRepository.update(id, {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.estimatedValue !== undefined ? { estimatedValue: input.estimatedValue } : {}),
      ...(input.expectedCloseDate !== undefined
        ? { expectedCloseDate: input.expectedCloseDate ? new Date(`${input.expectedCloseDate}T00:00:00.000Z`) : null }
        : {}),
      ...(input.assignedToId !== undefined ? { assignedToId: owner.id } : {}),
      ...(input.leadId !== undefined ? { leadId: input.leadId } : {}),
      ...(input.companyId !== undefined ? { companyId: input.companyId } : {}),
      ...(input.contactId !== undefined ? { contactId: input.contactId } : {}),
      ...(input.archived !== undefined ? { archivedAt: input.archived ? new Date() : null } : {}),
    });
    return sanitizeNestedRelationships(updated, actor);
  },

  async transitionDealStage(actor: AuthenticatedUser, rawId: string, payload: unknown) {
    assertActiveUser(actor);
    const id = idParamSchema.parse(rawId);
    const { stage } = transitionDealStageSchema.parse(payload);
    const deal = await dealRepository.transitionStage(id, stage, actor);
    if (!deal) {
      if (await dealRepository.existsById(id)) {
        throw new ForbiddenError("You do not have permission to change this deal's stage.");
      }
      throw new NotFoundError("Deal not found.");
    }
    return sanitizeNestedRelationships(deal, actor);
  },
};
