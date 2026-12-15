import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "@/lib/api/errors";
import {
  assertActiveUser,
  assertAdmin,
  type AuthenticatedUser,
} from "@/lib/permissions/rbac";
import {
  createCompanySchema,
  idParamSchema,
  listCompaniesQuerySchema,
  updateCompanySchema,
} from "@/lib/validations/crm";
import { companyRepository } from "@/repositories/company.repo";

export const companyService = {
  async listCompanies(
    actor: AuthenticatedUser,
    rawQuery: Record<string, unknown>
  ) {
    assertActiveUser(actor);
    const query = listCompaniesQuerySchema.parse(rawQuery);
    const includeArchived =
      actor.role === "ADMIN" ? query.includeArchived : false;

    const { items, total } = await companyRepository.list(actor, {
      search: query.search,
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

  async getCompanyById(actor: AuthenticatedUser, rawId: string) {
    assertActiveUser(actor);
    const id = idParamSchema.parse(rawId);

    const company = await companyRepository.findByIdForActor(id, actor);
    if (company) return company;

    const exists = await companyRepository.existsById(id);
    if (exists) {
      throw new ForbiddenError("You do not have permission to view this company.");
    }
    throw new NotFoundError("Company not found.");
  },

  async createCompany(actor: AuthenticatedUser, payload: unknown) {
    assertActiveUser(actor);
    const input = createCompanySchema.parse(payload);

    return companyRepository.create({
      name: input.name,
      website: input.website ?? null,
      industry: input.industry ?? null,
    });
  },

  async updateCompany(
    actor: AuthenticatedUser,
    rawId: string,
    payload: unknown
  ) {
    assertActiveUser(actor);
    const id = idParamSchema.parse(rawId);
    const input = updateCompanySchema.parse(payload);

    const existing = await companyRepository.findByIdForActor(id, actor);
    if (!existing) {
      const exists = await companyRepository.existsById(id);
      if (exists) {
        throw new ForbiddenError(
          "You do not have permission to update this company."
        );
      }
      throw new NotFoundError("Company not found.");
    }

    if (input.archived !== undefined && actor.role !== "ADMIN") {
      throw new ForbiddenError("Only administrators can archive companies.");
    }

    return companyRepository.update(id, {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.website !== undefined ? { website: input.website } : {}),
      ...(input.industry !== undefined ? { industry: input.industry } : {}),
      ...(input.archived !== undefined
        ? { archivedAt: input.archived ? new Date() : null }
        : {}),
    });
  },

  async deleteCompany(actor: AuthenticatedUser, rawId: string) {
    assertAdmin(actor);
    const id = idParamSchema.parse(rawId);

    const exists = await companyRepository.existsById(id);
    if (!exists) {
      throw new NotFoundError("Company not found.");
    }

    const deps = await companyRepository.countDependencies(id);
    if (deps.total > 0) {
      throw new ConflictError(
        "Cannot delete a company with associated contacts, leads, or deals. Archive it instead."
      );
    }

    await companyRepository.deleteById(id);
    return { deleted: true, id };
  },
};
