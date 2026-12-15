import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma/client";
import type { AuthenticatedUser } from "@/lib/permissions/rbac";
import { scopeWhereByRole } from "@/lib/permissions/rbac";

const CONTACT_SORT_FIELDS = {
  name: "name",
  email: "email",
  createdAt: "createdAt",
  updatedAt: "updatedAt",
} as const;

export type ContactSortField = keyof typeof CONTACT_SORT_FIELDS;

/**
 * Sales Representatives can view contacts linked to their own leads/deals/tasks
 * or unassociated contacts, never contacts exclusively linked to another rep's records.
 */
export function contactAccessWhere(actor: AuthenticatedUser): Prisma.ContactWhereInput {
  if (actor.role === "ADMIN") {
    return {};
  }
  return {
    OR: [
      { leads: { some: { assignedToId: actor.id, archivedAt: null } } },
      { deals: { some: { assignedToId: actor.id, archivedAt: null } } },
      {
        AND: [
          { leads: { none: {} } },
          { deals: { none: {} } },
          {
            OR: [
              { companyId: null },
              {
                company: {
                  OR: [
                    { leads: { some: { assignedToId: actor.id, archivedAt: null } } },
                    { deals: { some: { assignedToId: actor.id, archivedAt: null } } },
                    { AND: [{ leads: { none: {} } }, { deals: { none: {} } }] },
                  ],
                },
              },
            ],
          },
        ],
      },
    ],
  };
}

export const contactRepository = {
  async list(
    actor: AuthenticatedUser,
    params: {
      search?: string;
      companyId?: string;
      includeArchived: boolean;
      page: number;
      pageSize: number;
      sortBy: ContactSortField;
      sortOrder: "asc" | "desc";
    }
  ) {
    const where: Prisma.ContactWhereInput = {
      AND: [
        contactAccessWhere(actor),
        params.includeArchived ? {} : { archivedAt: null },
        params.companyId ? { companyId: params.companyId } : {},
        params.search
          ? {
              OR: [
                { name: { contains: params.search, mode: "insensitive" } },
                { email: { contains: params.search, mode: "insensitive" } },
                { phone: { contains: params.search, mode: "insensitive" } },
              ],
            }
          : {},
      ],
    };

    const orderByField = CONTACT_SORT_FIELDS[params.sortBy] ?? "createdAt";
    const skip = (params.page - 1) * params.pageSize;
    const repScope = scopeWhereByRole(actor);

    const [items, total] = await Promise.all([
      prisma.contact.findMany({
        where,
        orderBy: { [orderByField]: params.sortOrder },
        skip,
        take: params.pageSize,
        include: {
          company: {
            select: { id: true, name: true, industry: true },
          },
          _count: {
            select: {
              leads: { where: { ...repScope, archivedAt: null } },
              deals: { where: { ...repScope, archivedAt: null } },
            },
          },
        },
      }),
      prisma.contact.count({ where }),
    ]);

    return { items, total };
  },

  async findByIdForActor(id: string, actor: AuthenticatedUser) {
    const repScope = scopeWhereByRole(actor);

    return prisma.contact.findFirst({
      where: {
        id,
        ...contactAccessWhere(actor),
      },
      include: {
        company: {
          select: { id: true, name: true, website: true, industry: true },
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
        activities: {
          orderBy: { createdAt: "desc" },
          take: 50,
          select: {
            id: true,
            type: true,
            content: true,
            createdAt: true,
            createdBy: { select: { id: true, name: true } },
          },
        },
      },
    });
  },

  async canAccessById(id: string, actor: AuthenticatedUser) {
    const record = await prisma.contact.findFirst({
      where: { id, ...contactAccessWhere(actor) },
      select: { id: true },
    });
    return Boolean(record);
  },

  async existsById(id: string) {
    return prisma.contact.findUnique({
      where: { id },
      select: { id: true, name: true, companyId: true, archivedAt: true },
    });
  },

  async create(data: {
    name: string;
    email: string;
    phone: string | null;
    companyId: string | null;
  }) {
    return prisma.contact.create({
      data,
      include: {
        company: { select: { id: true, name: true } },
      },
    });
  },

  async update(
    id: string,
    data: {
      name?: string;
      email?: string;
      phone?: string | null;
      companyId?: string | null;
      archivedAt?: Date | null;
    }
  ) {
    return prisma.contact.update({
      where: { id },
      data,
      include: {
        company: { select: { id: true, name: true } },
      },
    });
  },

  async countDependencies(id: string) {
    const [leads, deals, tasks, activities] = await Promise.all([
      prisma.lead.count({ where: { contactId: id } }),
      prisma.deal.count({ where: { contactId: id } }),
      prisma.task.count({ where: { contactId: id } }),
      prisma.activity.count({ where: { contactId: id } }),
    ]);
    return {
      leads,
      deals,
      tasks,
      activities,
      total: leads + deals + tasks + activities,
    };
  },

  async deleteById(id: string) {
    return prisma.contact.delete({ where: { id } });
  },
};
