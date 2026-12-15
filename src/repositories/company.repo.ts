import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma/client";
import type { AuthenticatedUser } from "@/lib/permissions/rbac";
import { scopeWhereByRole } from "@/lib/permissions/rbac";

const COMPANY_SORT_FIELDS = {
  name: "name",
  industry: "industry",
  createdAt: "createdAt",
  updatedAt: "updatedAt",
} as const;

export type CompanySortField = keyof typeof COMPANY_SORT_FIELDS;

/**
 * Sales Representatives can view companies linked to their own leads/deals
 * or unassociated companies (e.g. newly created before linking), never companies
 * exclusive to another representative's leads or deals.
 */
function buildCompanyAccessWhere(actor: AuthenticatedUser): Prisma.CompanyWhereInput {
  if (actor.role === "ADMIN") {
    return {};
  }
  return {
    OR: [
      { leads: { some: { assignedToId: actor.id, archivedAt: null } } },
      { deals: { some: { assignedToId: actor.id, archivedAt: null } } },
      {
        AND: [{ leads: { none: {} } }, { deals: { none: {} } }],
      },
    ],
  };
}

function buildCompanyContactAccessWhere(
  actor: AuthenticatedUser
): Prisma.ContactWhereInput {
  if (actor.role === "ADMIN") return {};
  return {
    OR: [
      { leads: { some: { assignedToId: actor.id, archivedAt: null } } },
      { deals: { some: { assignedToId: actor.id, archivedAt: null } } },
      { AND: [{ leads: { none: {} } }, { deals: { none: {} } }] },
    ],
  };
}

export const companyRepository = {
  async list(
    actor: AuthenticatedUser,
    params: {
      search?: string;
      includeArchived: boolean;
      page: number;
      pageSize: number;
      sortBy: CompanySortField;
      sortOrder: "asc" | "desc";
    }
  ) {
    const where: Prisma.CompanyWhereInput = {
      AND: [
        buildCompanyAccessWhere(actor),
        params.includeArchived ? {} : { archivedAt: null },
        params.search
          ? {
              OR: [
                { name: { contains: params.search, mode: "insensitive" } },
                { industry: { contains: params.search, mode: "insensitive" } },
                { website: { contains: params.search, mode: "insensitive" } },
              ],
            }
          : {},
      ],
    };

    const orderByField = COMPANY_SORT_FIELDS[params.sortBy] ?? "name";
    const skip = (params.page - 1) * params.pageSize;

    const repScope = scopeWhereByRole(actor);

    const [items, total] = await Promise.all([
      prisma.company.findMany({
        where,
        orderBy: { [orderByField]: params.sortOrder },
        skip,
        take: params.pageSize,
        include: {
          _count: {
            select: {
              contacts: {
                where: {
                  ...buildCompanyContactAccessWhere(actor),
                  archivedAt: null,
                },
              },
              leads: { where: { ...repScope, archivedAt: null } },
              deals: { where: { ...repScope, archivedAt: null } },
            },
          },
        },
      }),
      prisma.company.count({ where }),
    ]);

    return { items, total };
  },

  async findByIdForActor(id: string, actor: AuthenticatedUser) {
    const repScope = scopeWhereByRole(actor);

    return prisma.company.findFirst({
      where: {
        id,
        ...buildCompanyAccessWhere(actor),
      },
      include: {
        contacts: {
          where: { ...buildCompanyContactAccessWhere(actor), archivedAt: null },
          orderBy: { name: "asc" },
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            createdAt: true,
          },
        },
        leads: {
          where: { ...repScope, archivedAt: null },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            fullName: true,
            email: true,
            status: true,
            priority: true,
            assignedTo: { select: { id: true, name: true } },
          },
        },
        deals: {
          where: { ...repScope, archivedAt: null },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            title: true,
            estimatedValue: true,
            stage: true,
            expectedCloseDate: true,
            assignedTo: { select: { id: true, name: true } },
          },
        },
      },
    });
  },

  async canAccessById(id: string, actor: AuthenticatedUser) {
    const record = await prisma.company.findFirst({
      where: { id, ...buildCompanyAccessWhere(actor) },
      select: { id: true },
    });
    return Boolean(record);
  },

  async existsById(id: string) {
    return prisma.company.findUnique({
      where: { id },
      select: { id: true, name: true, archivedAt: true },
    });
  },

  async create(data: {
    name: string;
    website: string | null;
    industry: string | null;
  }) {
    return prisma.company.create({
      data,
    });
  },

  async update(
    id: string,
    data: {
      name?: string;
      website?: string | null;
      industry?: string | null;
      archivedAt?: Date | null;
    }
  ) {
    return prisma.company.update({
      where: { id },
      data,
    });
  },

  async countDependencies(id: string) {
    const [contacts, leads, deals] = await Promise.all([
      prisma.contact.count({ where: { companyId: id } }),
      prisma.lead.count({ where: { companyId: id } }),
      prisma.deal.count({ where: { companyId: id } }),
    ]);
    return { contacts, leads, deals, total: contacts + leads + deals };
  },

  async deleteById(id: string) {
    return prisma.company.delete({ where: { id } });
  },
};
