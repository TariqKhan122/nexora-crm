import { Prisma, type TaskStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma/client";
import type { AuthenticatedUser } from "@/lib/permissions/rbac";
import { scopeWhereByRole } from "@/lib/permissions/rbac";
import { contactAccessWhere } from "@/repositories/contact.repo";

const TASK_SORT_FIELDS = {
  title: "title",
  dueDate: "dueDate",
  status: "status",
  createdAt: "createdAt",
  updatedAt: "updatedAt",
} as const;
export type TaskSortField = keyof typeof TASK_SORT_FIELDS;

const TASK_INCLUDE = {
  assignedTo: { select: { id: true, name: true, email: true } },
  lead: { select: { id: true, fullName: true, email: true, assignedToId: true } },
  contact: { select: { id: true, name: true, email: true, phone: true } },
  deal: { select: { id: true, title: true, stage: true, assignedToId: true } },
} satisfies Prisma.TaskInclude;

export const taskRepository = {
  async list(actor: AuthenticatedUser, params: {
    search?: string;
    status?: TaskStatus;
    ownerId?: string;
    dueFrom?: Date;
    dueTo?: Date;
    bucket: "all" | "upcoming" | "overdue";
    now: Date;
    page: number;
    pageSize: number;
    sortBy: TaskSortField;
    sortOrder: "asc" | "desc";
  }) {
    const ownerScope = actor.role === "ADMIN"
      ? (params.ownerId ? { assignedToId: params.ownerId } : {})
      : scopeWhereByRole(actor);
    const dateFilter: Prisma.TaskWhereInput = {
      ...(params.dueFrom || params.dueTo ? {
        dueDate: {
          ...(params.dueFrom ? { gte: params.dueFrom } : {}),
          ...(params.dueTo ? { lte: params.dueTo } : {}),
        },
      } : {}),
    };
    const bucketFilter: Prisma.TaskWhereInput = params.bucket === "overdue"
      ? { status: "PENDING", dueDate: { lt: params.now } }
      : params.bucket === "upcoming"
        ? { status: "PENDING", dueDate: { gte: params.now } }
        : {};
    const where: Prisma.TaskWhereInput = {
      AND: [
        ownerScope,
        params.status ? { status: params.status } : {},
        dateFilter,
        bucketFilter,
        params.search ? {
          OR: [
            { title: { contains: params.search, mode: "insensitive" } },
            { description: { contains: params.search, mode: "insensitive" } },
            { lead: { is: { AND: [
              { OR: [
                { fullName: { contains: params.search, mode: "insensitive" } },
                { email: { contains: params.search, mode: "insensitive" } },
              ] },
              ...(actor.role === "SALES_REP" ? [{ assignedToId: actor.id }] : []),
            ] } } },
            { deal: { is: { AND: [
              { title: { contains: params.search, mode: "insensitive" } },
              ...(actor.role === "SALES_REP" ? [{ assignedToId: actor.id }] : []),
            ] } } },
            { contact: { is: { AND: [
              contactAccessWhere(actor),
              { OR: [
                { name: { contains: params.search, mode: "insensitive" } },
                { email: { contains: params.search, mode: "insensitive" } },
              ] },
            ] } } },
          ],
        } : {},
      ],
    };
    const skip = (params.page - 1) * params.pageSize;
    const orderByField = TASK_SORT_FIELDS[params.sortBy];
    const accessWhere: Prisma.TaskWhereInput = scopeWhereByRole(actor);
    const [items, total, overdueCount, upcomingCount] = await Promise.all([
      prisma.task.findMany({
        where,
        orderBy: [{ [orderByField]: params.sortOrder }, { id: "asc" }],
        skip,
        take: params.pageSize,
        include: TASK_INCLUDE,
      }),
      prisma.task.count({ where }),
      prisma.task.count({ where: { ...accessWhere, status: "PENDING", dueDate: { lt: params.now } } }),
      prisma.task.count({ where: { ...accessWhere, status: "PENDING", dueDate: { gte: params.now } } }),
    ]);
    return { items, total, overdueCount, upcomingCount };
  },

  async findByIdForActor(id: string, actor: AuthenticatedUser) {
    return prisma.task.findFirst({ where: { id, ...scopeWhereByRole(actor) }, include: TASK_INCLUDE });
  },

  async findForUpdate(id: string, actor: AuthenticatedUser) {
    return prisma.task.findFirst({
      where: { id, ...scopeWhereByRole(actor) },
      select: { id: true, assignedToId: true, leadId: true, contactId: true, dealId: true },
    });
  },

  async existsById(id: string) {
    return prisma.task.findUnique({ where: { id }, select: { id: true } });
  },

  async create(data: {
    title: string; description: string | null; dueDate: Date; assignedToId: string;
    leadId: string | null; contactId: string | null; dealId: string | null;
  }) {
    return prisma.task.create({ data, include: TASK_INCLUDE });
  },

  async update(id: string, data: {
    title?: string; description?: string | null; dueDate?: Date; assignedToId?: string;
    leadId?: string | null; contactId?: string | null; dealId?: string | null;
  }) {
    return prisma.task.update({ where: { id }, data, include: TASK_INCLUDE });
  },

  async updateStatus(id: string, actor: AuthenticatedUser, status: TaskStatus) {
    const completedAt = status === "COMPLETED" ? new Date() : null;
    const result = await prisma.task.updateMany({
      where: { id, ...scopeWhereByRole(actor) },
      data: { status, completedAt },
    });
    if (result.count === 0) return null;
    return prisma.task.findFirst({ where: { id, ...scopeWhereByRole(actor) }, include: TASK_INCLUDE });
  },
};
