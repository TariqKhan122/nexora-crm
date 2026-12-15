import {
  type LeadSource,
  type LeadStatus,
  type Priority,
  Prisma,
} from "@prisma/client";
import { prisma } from "@/lib/prisma/client";
import type { AuthenticatedUser } from "@/lib/permissions/rbac";
import { scopeWhereByRole } from "@/lib/permissions/rbac";
import { workflowAutomationService } from "@/services/workflow-automation.service";

const LEAD_SORT_FIELDS = {
  fullName: "fullName",
  email: "email",
  status: "status",
  priority: "priority",
  source: "source",
  createdAt: "createdAt",
  updatedAt: "updatedAt",
} as const;

export type LeadSortField = keyof typeof LEAD_SORT_FIELDS;

export const leadRepository = {
  async list(
    actor: AuthenticatedUser,
    params: {
      search?: string;
      status?: LeadStatus;
      source?: LeadSource;
      priority?: Priority;
      ownerId?: string;
      includeArchived: boolean;
      page: number;
      pageSize: number;
      sortBy: LeadSortField;
      sortOrder: "asc" | "desc";
    }
  ) {
    const roleScope = scopeWhereByRole(actor);

    const ownerFilter: Prisma.LeadWhereInput =
      actor.role === "ADMIN" && params.ownerId
        ? params.ownerId === "unassigned"
          ? { assignedToId: null }
          : { assignedToId: params.ownerId }
        : {};

    const where: Prisma.LeadWhereInput = {
      ...roleScope,
      ...ownerFilter,
      ...(params.includeArchived ? {} : { archivedAt: null }),
      ...(params.status ? { status: params.status } : {}),
      ...(params.source ? { source: params.source } : {}),
      ...(params.priority ? { priority: params.priority } : {}),
      ...(params.search
        ? {
            OR: [
              { fullName: { contains: params.search, mode: "insensitive" } },
              { email: { contains: params.search, mode: "insensitive" } },
              { companyName: { contains: params.search, mode: "insensitive" } },
            ],
          }
        : {}),
    };

    const orderByField = LEAD_SORT_FIELDS[params.sortBy] ?? "createdAt";
    const skip = (params.page - 1) * params.pageSize;

    const [items, total] = await Promise.all([
      prisma.lead.findMany({
        where,
        orderBy: { [orderByField]: params.sortOrder },
        skip,
        take: params.pageSize,
        include: {
          assignedTo: {
            select: { id: true, name: true, email: true, role: true },
          },
          company: {
            select: { id: true, name: true },
          },
          contact: {
            select: { id: true, name: true, email: true },
          },
        },
      }),
      prisma.lead.count({ where }),
    ]);

    return { items, total };
  },

  async findRawById(id: string) {
    return prisma.lead.findUnique({
      where: { id },
      select: {
        id: true,
        assignedToId: true,
        archivedAt: true,
        companyId: true,
        contactId: true,
      },
    });
  },

  async findDetailById(id: string, actor: AuthenticatedUser) {
    const repScope = scopeWhereByRole(actor);

    return prisma.lead.findUnique({
      where: { id },
      include: {
        assignedTo: {
          select: { id: true, name: true, email: true, role: true, isActive: true },
        },
        company: {
          select: { id: true, name: true, website: true, industry: true },
        },
        contact: {
          select: { id: true, name: true, email: true, phone: true },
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
        tasks: {
          where: { ...repScope },
          orderBy: { dueDate: "asc" },
          select: {
            id: true,
            title: true,
            dueDate: true,
            status: true,
            assignedTo: { select: { id: true, name: true } },
          },
        },
        activities: {
          orderBy: { createdAt: "desc" },
          take: 25,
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

  async create(data: {
    fullName: string;
    email: string;
    phone: string | null;
    companyName: string | null;
    companyId: string | null;
    contactId: string | null;
    source: LeadSource;
    status: LeadStatus;
    priority: Priority;
    notes: string | null;
    assignedToId: string | null;
  }) {
    return prisma.lead.create({
      data,
      include: {
        assignedTo: { select: { id: true, name: true, email: true } },
        company: { select: { id: true, name: true } },
        contact: { select: { id: true, name: true, email: true } },
      },
    });
  },

  async update(
    id: string,
    data: {
      fullName?: string;
      email?: string;
      phone?: string | null;
      companyName?: string | null;
      companyId?: string | null;
      contactId?: string | null;
      source?: LeadSource;
      status?: LeadStatus;
      priority?: Priority;
      notes?: string | null;
      assignedToId?: string | null;
      archivedAt?: Date | null;
    }
  ) {
    return prisma.lead.update({
      where: { id },
      data,
      include: {
        assignedTo: { select: { id: true, name: true, email: true } },
        company: { select: { id: true, name: true } },
        contact: { select: { id: true, name: true, email: true } },
      },
    });
  },

  async updateWithWorkflow(actor: AuthenticatedUser, id: string, data: {
    fullName?: string;
    email?: string;
    phone?: string | null;
    companyName?: string | null;
    companyId?: string | null;
    contactId?: string | null;
    source?: LeadSource;
    status?: LeadStatus;
    priority?: Priority;
    notes?: string | null;
    assignedToId?: string | null;
    archivedAt?: Date | null;
  }) {
    return prisma.$transaction(async (tx) => {
      // Serialize lead transitions so concurrent requests re-read the committed status.
      const locked = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`SELECT "id" FROM "leads" WHERE "id" = ${id} FOR UPDATE`);
      if (locked.length === 0) return null;
      const current = await tx.lead.findFirst({
        where: { id, ...scopeWhereByRole(actor) },
        select: { id: true, status: true },
      });
      if (!current) return null;

      const isQualificationTransition = data.status === "QUALIFIED" && current.status !== "QUALIFIED";
      const qualifiedAt = new Date();
      const lead = await tx.lead.update({
        where: { id },
        data,
        include: {
          assignedTo: { select: { id: true, name: true, email: true } },
          company: { select: { id: true, name: true } },
          contact: { select: { id: true, name: true, email: true } },
        },
      });
      const automation = isQualificationTransition
        ? await workflowAutomationService.onLeadQualified(tx, {
            id: lead.id,
            fullName: lead.fullName,
            assignedToId: lead.assignedToId,
          }, qualifiedAt)
        : undefined;
      return { lead, automation };
    });
  },

  async countDependencies(id: string) {
    const [deals, tasks] = await Promise.all([
      prisma.deal.count({ where: { leadId: id } }),
      prisma.task.count({ where: { leadId: id } }),
    ]);
    return { deals, tasks, total: deals + tasks };
  },

  async deleteById(id: string) {
    return prisma.lead.delete({ where: { id } });
  },
};
