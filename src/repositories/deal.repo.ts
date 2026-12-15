import {
  type DealStage,
  Prisma,
} from "@prisma/client";
import { ConflictError } from "@/lib/api/errors";
import { prisma } from "@/lib/prisma/client";
import type { AuthenticatedUser } from "@/lib/permissions/rbac";
import { scopeWhereByRole } from "@/lib/permissions/rbac";

const DEAL_SORT_FIELDS = {
  title: "title",
  estimatedValue: "estimatedValue",
  expectedCloseDate: "expectedCloseDate",
  stage: "stage",
  createdAt: "createdAt",
  updatedAt: "updatedAt",
} as const;

export type DealSortField = keyof typeof DEAL_SORT_FIELDS;

const DEAL_LIST_INCLUDE = {
  assignedTo: { select: { id: true, name: true, email: true } },
  lead: {
    select: {
      id: true,
      fullName: true,
      email: true,
      status: true,
      assignedToId: true,
    },
  },
  company: { select: { id: true, name: true, website: true, industry: true } },
  contact: {
    select: { id: true, name: true, email: true, phone: true, companyId: true },
  },
} satisfies Prisma.DealInclude;

const DEAL_DETAIL_INCLUDE = {
  ...DEAL_LIST_INCLUDE,
  stageHistory: {
    orderBy: { changedAt: "desc" as const },
    include: { changedBy: { select: { id: true, name: true } } },
  },
  activities: {
    orderBy: { createdAt: "desc" as const },
    take: 50,
    select: {
      id: true,
      type: true,
      content: true,
      createdAt: true,
      createdBy: { select: { id: true, name: true } },
    },
  },
} satisfies Prisma.DealInclude;

export const dealRepository = {
  async list(
    actor: AuthenticatedUser,
    params: {
      search?: string;
      stage?: DealStage;
      ownerId?: string;
      companyId?: string;
      leadId?: string;
      expectedCloseFrom?: Date;
      expectedCloseTo?: Date;
      includeArchived: boolean;
      page: number;
      pageSize: number;
      sortBy: DealSortField;
      sortOrder: "asc" | "desc";
    }
  ) {
    const ownerScope =
      actor.role === "ADMIN"
        ? params.ownerId
          ? { assignedToId: params.ownerId }
          : {}
        : scopeWhereByRole(actor);

    const where: Prisma.DealWhereInput = {
      AND: [
        ownerScope,
        params.includeArchived ? {} : { archivedAt: null },
        params.stage ? { stage: params.stage } : {},
        params.companyId ? { companyId: params.companyId } : {},
        params.leadId ? { leadId: params.leadId } : {},
        params.expectedCloseFrom || params.expectedCloseTo
          ? {
              expectedCloseDate: {
                ...(params.expectedCloseFrom ? { gte: params.expectedCloseFrom } : {}),
                ...(params.expectedCloseTo ? { lte: params.expectedCloseTo } : {}),
              },
            }
          : {},
        params.search
          ? {
              OR: [
                { title: { contains: params.search, mode: "insensitive" } },
                { company: { is: { name: { contains: params.search, mode: "insensitive" } } } },
                {
                  lead: {
                    is: {
                      AND: [
                        { fullName: { contains: params.search, mode: "insensitive" } },
                        ...(actor.role === "SALES_REP" ? [{ assignedToId: actor.id }] : []),
                      ],
                    },
                  },
                },
                {
                  lead: {
                    is: {
                      AND: [
                        { email: { contains: params.search, mode: "insensitive" } },
                        ...(actor.role === "SALES_REP" ? [{ assignedToId: actor.id }] : []),
                      ],
                    },
                  },
                },
              ],
            }
          : {},
      ],
    };

    const field = DEAL_SORT_FIELDS[params.sortBy];
    const skip = (params.page - 1) * params.pageSize;
    const [items, total] = await Promise.all([
      prisma.deal.findMany({
        where,
        orderBy: [{ [field]: params.sortOrder }, { id: "asc" }],
        skip,
        take: params.pageSize,
        include: DEAL_LIST_INCLUDE,
      }),
      prisma.deal.count({ where }),
    ]);
    return { items, total };
  },

  async findByIdForActor(id: string, actor: AuthenticatedUser) {
    return prisma.deal.findFirst({
      where: { id, ...scopeWhereByRole(actor) },
      include: DEAL_DETAIL_INCLUDE,
    });
  },

  async findForUpdate(id: string, actor: AuthenticatedUser) {
    return prisma.deal.findFirst({
      where: { id, ...scopeWhereByRole(actor) },
      select: {
        id: true,
        assignedToId: true,
        leadId: true,
        companyId: true,
        contactId: true,
        archivedAt: true,
      },
    });
  },

  async existsById(id: string) {
    return prisma.deal.findUnique({ where: { id }, select: { id: true } });
  },

  async create(data: {
    title: string;
    estimatedValue: number;
    expectedCloseDate: Date | null;
    stage: DealStage;
    assignedToId: string;
    leadId: string | null;
    companyId: string | null;
    contactId: string | null;
    actorId: string;
  }) {
    return prisma.$transaction(async (tx) => {
      const now = new Date();
      const deal = await tx.deal.create({
        data: {
          title: data.title,
          estimatedValue: new Prisma.Decimal(data.estimatedValue),
          expectedCloseDate: data.expectedCloseDate,
          stage: data.stage,
          assignedToId: data.assignedToId,
          leadId: data.leadId,
          companyId: data.companyId,
          contactId: data.contactId,
          wonAt: data.stage === "WON" ? now : null,
          lostAt: data.stage === "LOST" ? now : null,
        },
      });
      await tx.dealStageHistory.create({
        data: {
          dealId: deal.id,
          fromStage: null,
          toStage: data.stage,
          changedById: data.actorId,
        },
      });
      return tx.deal.findUniqueOrThrow({
        where: { id: deal.id },
        include: DEAL_DETAIL_INCLUDE,
      });
    });
  },

  async update(
    id: string,
    data: {
      title?: string;
      estimatedValue?: number;
      expectedCloseDate?: Date | null;
      assignedToId?: string;
      leadId?: string | null;
      companyId?: string | null;
      contactId?: string | null;
      archivedAt?: Date | null;
    }
  ) {
    return prisma.deal.update({
      where: { id },
      data: {
        ...data,
        ...(data.estimatedValue !== undefined
          ? { estimatedValue: new Prisma.Decimal(data.estimatedValue) }
          : {}),
      },
      include: DEAL_DETAIL_INCLUDE,
    });
  },

  async transitionStage(
    id: string,
    stage: DealStage,
    actor: AuthenticatedUser
  ) {
    return prisma.$transaction(async (tx) => {
      const current = await tx.deal.findFirst({
        where: { id, ...scopeWhereByRole(actor) },
        select: { id: true, stage: true, archivedAt: true },
      });
      if (!current) return null;
      if (current.archivedAt) {
        throw new ConflictError("Archived deals cannot change stage. Restore the deal first.");
      }

      if (current.stage !== stage) {
        const now = new Date();
        const result = await tx.deal.updateMany({
          where: {
            id,
            stage: current.stage,
            archivedAt: null,
            ...scopeWhereByRole(actor),
          },
          data: {
            stage,
            wonAt: stage === "WON" ? now : null,
            lostAt: stage === "LOST" ? now : null,
          },
        });
        if (result.count !== 1) {
          throw new ConflictError("Deal stage changed concurrently. Refresh and try again.");
        }
        await tx.dealStageHistory.create({
          data: {
            dealId: id,
            fromStage: current.stage,
            toStage: stage,
            changedById: actor.id,
          },
        });
      }

      return tx.deal.findFirst({
        where: { id, ...scopeWhereByRole(actor) },
        include: DEAL_DETAIL_INCLUDE,
      });
    });
  },
};
