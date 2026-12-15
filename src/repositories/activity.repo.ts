import { Prisma, type ActivityType } from "@prisma/client";
import { prisma } from "@/lib/prisma/client";
import type { AuthenticatedUser } from "@/lib/permissions/rbac";
import { contactAccessWhere } from "@/repositories/contact.repo";

const ACTIVITY_INCLUDE = {
  createdBy: { select: { id: true, name: true } },
  lead: { select: { id: true, fullName: true, email: true, assignedToId: true } },
  contact: { select: { id: true, name: true, email: true, phone: true } },
  deal: { select: { id: true, title: true, stage: true, assignedToId: true } },
} satisfies Prisma.ActivityInclude;

function activityAccessWhere(actor: AuthenticatedUser): Prisma.ActivityWhereInput {
  if (actor.role === "ADMIN") return {};
  return {
    OR: [
      { lead: { is: { assignedToId: actor.id } } },
      { deal: { is: { assignedToId: actor.id } } },
      { contact: { is: contactAccessWhere(actor) } },
    ],
  };
}

export const activityRepository = {
  async list(actor: AuthenticatedUser, params: {
    leadId?: string; contactId?: string; dealId?: string; page: number; pageSize: number;
  }) {
    const where: Prisma.ActivityWhereInput = {
      AND: [
        activityAccessWhere(actor),
        params.leadId ? { leadId: params.leadId } : {},
        params.contactId ? { contactId: params.contactId } : {},
        params.dealId ? { dealId: params.dealId } : {},
      ],
    };
    const [items, total] = await Promise.all([
      prisma.activity.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (params.page - 1) * params.pageSize,
        take: params.pageSize,
        include: ACTIVITY_INCLUDE,
      }),
      prisma.activity.count({ where }),
    ]);
    return { items, total };
  },

  async create(data: {
    type: ActivityType; content: string; createdById: string;
    leadId: string | null; contactId: string | null; dealId: string | null;
  }) {
    return prisma.activity.create({ data, include: ACTIVITY_INCLUDE });
  },
};
