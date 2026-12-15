import { DealStage, LeadStatus, Prisma, TaskStatus } from "@prisma/client";
import { z } from "zod";
import { ValidationError } from "@/lib/api/errors";
import { scopeWhereByRole, type AuthenticatedUser } from "@/lib/permissions/rbac";
import { prisma } from "@/lib/prisma/client";

export const dashboardQuerySchema = z.object({
  range: z.enum(["today", "7d", "30d", "90d", "month", "year", "custom"]).default("30d"),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
}).superRefine((value, ctx) => {
  if (value.range === "custom" && (!value.from || !value.to)) {
    ctx.addIssue({ code: "custom", message: "Custom ranges require from and to dates." });
    return;
  }
  if (value.from && value.to) {
    const from = parseUtcDate(value.from);
    const to = parseUtcDate(value.to);
    if (!from || !to || from > to) ctx.addIssue({ code: "custom", message: "Date range is invalid." });
    else if ((to.getTime() - from.getTime()) / 86_400_000 > 365) ctx.addIssue({ code: "custom", message: "Custom ranges cannot exceed 366 days." });
  }
});

function parseUtcDate(value: string): Date | null {
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

export type DashboardQuery = z.infer<typeof dashboardQuerySchema>;

export function resolveDashboardRange(query: DashboardQuery, now = new Date()) {
  let start: Date;
  let end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  if (query.range === "custom") {
    start = parseUtcDate(query.from!)!;
    end = new Date(parseUtcDate(query.to!)!.getTime() + 86_400_000);
  } else {
    switch (query.range) {
      case "today": start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())); break;
      case "7d": start = new Date(end.getTime() - 7 * 86_400_000); break;
      case "30d": start = new Date(end.getTime() - 30 * 86_400_000); break;
      case "90d": start = new Date(end.getTime() - 90 * 86_400_000); break;
      case "month": start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)); break;
      case "year": start = new Date(Date.UTC(now.getUTCFullYear(), 0, 1)); break;
    }
  }
  if (start > now || end <= start || (end.getTime() - start.getTime()) / 86_400_000 > 366) {
    throw new ValidationError("Date range is invalid or exceeds 366 days.");
  }
  return { start, end };
}

const activeStages = [DealStage.NEW_OPPORTUNITY, DealStage.IN_DISCUSSION, DealStage.PROPOSAL, DealStage.NEGOTIATION];
const activeStageSet: ReadonlySet<string> = new Set(activeStages);
const stages = Object.values(DealStage);
const dateBucket = (date: Date, spanDays: number) => {
  if (spanDays > 120) return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
  return date.toISOString().slice(0, 10);
};

export const dashboardService = {
  async getAnalytics(actor: AuthenticatedUser, rawQuery: Record<string, unknown> = {}) {
    const parsed = dashboardQuerySchema.safeParse(rawQuery);
    if (!parsed.success) throw parsed.error;
    const query = parsed.data;
    const { start, end } = resolveDashboardRange(query);
    const spanDays = (end.getTime() - start.getTime()) / 86_400_000;
    const ownerScope = scopeWhereByRole(actor);
    const leadWhere: Prisma.LeadWhereInput = { ...ownerScope, archivedAt: null, createdAt: { gte: start, lt: end } };
    const dealBase: Prisma.DealWhereInput = { ...ownerScope, archivedAt: null };
    const taskScope: Prisma.TaskWhereInput = { ...ownerScope };
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    const [leadCounts, leadRows, stageRows, pipeline, stageValues, won, wonRows, lost, taskBuckets, users, teamLeads, teamDeals, teamWon, teamTasks] = await Promise.all([
      prisma.lead.groupBy({ by: ["status"], where: leadWhere, _count: { _all: true } }),
      prisma.lead.findMany({ where: leadWhere, select: { createdAt: true } }),
      prisma.deal.groupBy({ by: ["stage"], where: { ...dealBase, createdAt: { gte: start, lt: end } }, _count: { _all: true } }),
      prisma.deal.aggregate({ where: { ...dealBase, stage: { in: activeStages }, createdAt: { gte: start, lt: end } }, _count: { _all: true }, _sum: { estimatedValue: true } }),
      prisma.deal.groupBy({ by: ["stage"], where: { ...dealBase, stage: { in: activeStages }, createdAt: { gte: start, lt: end } }, _count: { _all: true }, _sum: { estimatedValue: true } }),
      prisma.deal.aggregate({ where: { ...dealBase, stage: DealStage.WON, wonAt: { gte: start, lt: end } }, _count: { _all: true }, _sum: { estimatedValue: true } }),
      prisma.deal.findMany({ where: { ...dealBase, stage: DealStage.WON, wonAt: { gte: start, lt: end } }, select: { wonAt: true, estimatedValue: true } }),
      prisma.deal.count({ where: { ...dealBase, stage: DealStage.LOST, lostAt: { gte: start, lt: end } } }),
      prisma.task.findMany({ where: { ...taskScope, dueDate: { gte: start, lt: end } }, select: { status: true, dueDate: true } }),
      actor.role === "ADMIN" ? prisma.user.findMany({ where: { role: "SALES_REP", isActive: true }, select: { id: true, name: true } }) : Promise.resolve([]),
      actor.role === "ADMIN" ? prisma.lead.groupBy({ by: ["assignedToId", "status"], where: { archivedAt: null, assignedToId: { not: null }, createdAt: { gte: start, lt: end } }, _count: { _all: true } }) : Promise.resolve([]),
      actor.role === "ADMIN" ? prisma.deal.groupBy({ by: ["assignedToId", "stage"], where: { archivedAt: null, createdAt: { gte: start, lt: end } }, _count: { _all: true }, _sum: { estimatedValue: true } }) : Promise.resolve([]),
      actor.role === "ADMIN" ? prisma.deal.groupBy({ by: ["assignedToId"], where: { archivedAt: null, stage: DealStage.WON, wonAt: { gte: start, lt: end } }, _count: { _all: true }, _sum: { estimatedValue: true } }) : Promise.resolve([]),
      actor.role === "ADMIN" ? prisma.task.groupBy({ by: ["assignedToId", "status"], where: { dueDate: { gte: start, lt: end } }, _count: { _all: true } }) : Promise.resolve([]),
    ]);
    const count = (rows: { status: string; _count: { _all: number } }[], status: string) => rows.find((row) => row.status === status)?._count._all ?? 0;
    const leadTotal = leadCounts.reduce((sum, row) => sum + row._count._all, 0);
    const qualifiedLeads = count(leadCounts as { status: string; _count: { _all: number } }[], LeadStatus.QUALIFIED);
    const convertedLeads = count(leadCounts as { status: string; _count: { _all: number } }[], LeadStatus.CONVERTED);
    const taskTotal = taskBuckets.length;
    const pendingTasks = taskBuckets.filter((task) => task.status === TaskStatus.PENDING).length;
    const completedTasks = taskBuckets.filter((task) => task.status === TaskStatus.COMPLETED).length;
    const overdueTasks = taskBuckets.filter((task) => task.status === TaskStatus.PENDING && task.dueDate < today).length;
    const daily = new Map<string, number>();
    leadRows.forEach(({ createdAt }) => { const key = dateBucket(createdAt, spanDays); daily.set(key, (daily.get(key) ?? 0) + 1); });
    const byStage = stages.map((stage) => {
      const row = stageRows.find((item) => item.stage === stage);
      return { stage, count: row?._count._all ?? 0 };
    });
    const adminTeam = actor.role === "ADMIN" ? users.map((user) => {
      const leadGroup = teamLeads.filter((row) => row.assignedToId === user.id);
      const dealGroup = teamDeals.filter((row) => row.assignedToId === user.id);
      const taskGroup = teamTasks.filter((row) => row.assignedToId === user.id);
      const activeDealRows = dealGroup.filter((row) => activeStageSet.has(row.stage));
      const wonRow = teamWon.find((row) => row.assignedToId === user.id);
      return {
        id: user.id, name: user.name,
        assignedLeads: leadGroup.reduce((sum, row) => sum + row._count._all, 0),
        qualifiedLeads: leadGroup.find((row) => row.status === LeadStatus.QUALIFIED)?._count._all ?? 0,
        activeDeals: activeDealRows.reduce((sum, row) => sum + row._count._all, 0),
        pipelineValue: activeDealRows.reduce((sum, row) => sum + Number(row._sum.estimatedValue ?? 0), 0),
        wonDeals: wonRow?._count._all ?? 0,
        wonRevenue: Number(wonRow?._sum.estimatedValue ?? 0),
        pendingTasks: taskGroup.find((row) => row.status === TaskStatus.PENDING)?._count._all ?? 0,
        completedTasks: taskGroup.find((row) => row.status === TaskStatus.COMPLETED)?._count._all ?? 0,
      };
    }) : undefined;
    const closedCount = won._count._all + lost;
    return {
      range: { preset: query.range, from: start.toISOString().slice(0, 10), to: new Date(end.getTime() - 86_400_000).toISOString().slice(0, 10), timezone: "UTC" },
      metrics: { totalLeads: leadTotal, newLeads: count(leadCounts as { status: string; _count: { _all: number } }[], LeadStatus.NEW), qualifiedLeads, activeDeals: pipeline._count._all, pipelineValue: Number(pipeline._sum.estimatedValue ?? 0), wonDeals: won._count._all, wonRevenue: Number(won._sum.estimatedValue ?? 0), lostDeals: lost, conversionRate: closedCount ? Math.round((won._count._all / closedCount) * 10000) / 100 : 0, pendingTasks, overdueTasks, completedTasks, taskTotal },
      charts: { leadsOverTime: [...daily].sort(([a], [b]) => a.localeCompare(b)).map(([date, count]) => ({ date, count })), dealsByStage: byStage, pipelineByStage: activeStages.map((stage) => { const row = stageValues.find((item) => item.stage === stage); return { stage, count: row?._count._all ?? 0, value: Number(row?._sum.estimatedValue ?? 0) }; }), wonVsLost: [{ outcome: "Won", count: won._count._all }, { outcome: "Lost", count: lost }], revenueOverTime: [...wonRows.reduce((map, deal) => { const date = dateBucket(deal.wonAt!, spanDays); map.set(date, (map.get(date) ?? 0) + Number(deal.estimatedValue)); return map; }, new Map<string, number>())].sort(([a], [b]) => a.localeCompare(b)).map(([date, revenue]) => ({ date, revenue })), leadConversion: [{ status: "New", count: count(leadCounts as { status: string; _count: { _all: number } }[], LeadStatus.NEW) }, { status: "Qualified", count: qualifiedLeads }, { status: "Converted", count: convertedLeads }], taskOverview: [{ status: "Pending", count: pendingTasks }, { status: "Completed", count: completedTasks }, { status: "Overdue", count: overdueTasks }] },
      ...(adminTeam ? { team: adminTeam } : {}),
    };
  },
};
