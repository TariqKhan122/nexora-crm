import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/lib/api/errors";
import {
  assertActiveUser,
  assertAdmin,
  type AuthenticatedUser,
} from "@/lib/permissions/rbac";
import {
  createContactSchema,
  idParamSchema,
  listContactsQuerySchema,
  updateContactSchema,
} from "@/lib/validations/crm";
import { companyRepository } from "@/repositories/company.repo";
import { contactRepository } from "@/repositories/contact.repo";

async function validateCompanyAssignment(
  companyId: string,
  actor: AuthenticatedUser
) {
  const accessible = await companyRepository.findByIdForActor(companyId, actor);
  if (accessible) {
    if (accessible.archivedAt) {
      throw new ValidationError("Cannot link contact to an archived company.");
    }
    return accessible;
  }
  const exists = await companyRepository.existsById(companyId);
  if (exists) {
    throw new ForbiddenError("You do not have access to the selected company.");
  }
  throw new NotFoundError("Selected company was not found.");
}

export const contactService = {
  async listContacts(
    actor: AuthenticatedUser,
    rawQuery: Record<string, unknown>
  ) {
    assertActiveUser(actor);
    const query = listContactsQuerySchema.parse(rawQuery);
    const includeArchived =
      actor.role === "ADMIN" ? query.includeArchived : false;

    const { items, total } = await contactRepository.list(actor, {
      search: query.search,
      companyId: query.companyId,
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

  async getContactById(actor: AuthenticatedUser, rawId: string) {
    assertActiveUser(actor);
    const id = idParamSchema.parse(rawId);

    const contact = await contactRepository.findByIdForActor(id, actor);
    if (contact) return contact;

    const exists = await contactRepository.existsById(id);
    if (exists) {
      throw new ForbiddenError("You do not have permission to view this contact.");
    }
    throw new NotFoundError("Contact not found.");
  },

  async createContact(actor: AuthenticatedUser, payload: unknown) {
    assertActiveUser(actor);
    const input = createContactSchema.parse(payload);

    if (input.companyId) {
      await validateCompanyAssignment(input.companyId, actor);
    }

    return contactRepository.create({
      name: input.name,
      email: input.email,
      phone: input.phone ?? null,
      companyId: input.companyId ?? null,
    });
  },

  async updateContact(
    actor: AuthenticatedUser,
    rawId: string,
    payload: unknown
  ) {
    assertActiveUser(actor);
    const id = idParamSchema.parse(rawId);
    const input = updateContactSchema.parse(payload);

    const existing = await contactRepository.findByIdForActor(id, actor);
    if (!existing) {
      const exists = await contactRepository.existsById(id);
      if (exists) {
        throw new ForbiddenError(
          "You do not have permission to update this contact."
        );
      }
      throw new NotFoundError("Contact not found.");
    }

    if (input.archived !== undefined && actor.role !== "ADMIN") {
      throw new ForbiddenError("Only administrators can archive contacts.");
    }

    if (input.companyId) {
      await validateCompanyAssignment(input.companyId, actor);
    }

    return contactRepository.update(id, {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.email !== undefined ? { email: input.email } : {}),
      ...(input.phone !== undefined ? { phone: input.phone } : {}),
      ...(input.companyId !== undefined ? { companyId: input.companyId } : {}),
      ...(input.archived !== undefined
        ? { archivedAt: input.archived ? new Date() : null }
        : {}),
    });
  },

  async deleteContact(actor: AuthenticatedUser, rawId: string) {
    assertAdmin(actor);
    const id = idParamSchema.parse(rawId);

    const exists = await contactRepository.existsById(id);
    if (!exists) {
      throw new NotFoundError("Contact not found.");
    }

    const deps = await contactRepository.countDependencies(id);
    if (deps.total > 0) {
      throw new ConflictError(
        "Cannot delete a contact with associated leads, deals, tasks, or activities. Archive it instead."
      );
    }

    await contactRepository.deleteById(id);
    return { deleted: true, id };
  },
};
