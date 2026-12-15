import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthenticatedUser } from "@/lib/permissions/rbac";

const { prismaMock } = vi.hoisted(() => ({
  prismaMock: {
    lead: { groupBy: vi.fn(), findMany: vi.fn() },
    deal: { groupBy: vi.fn(), aggregate: vi.fn(), findMany: vi.fn(), count: vi.fn() },
    task: { findMany: vi.fn(), groupBy: vi.fn() },
    user: { findMany: vi.fn() },
  },
}));
vi.mock("@/lib/prisma/client", () => ({ prisma: prismaMock }));
import { dashboardQuerySchema, resolveDashboardRange } from "@/services/dashboard.service";
import { dashboardService } from "@/services/dashboard.service";

const rep: AuthenticatedUser = { id: "rep_1", name: "Avery", email: "avery@example.test", role: "SALES_REP", isActive: true, createdAt: new Date(), updatedAt: new Date() };

describe("dashboard date filters", () => {
  const now = new Date("2026-12-15T17:30:00.000Z");

  it("uses UTC calendar boundaries for today", () => {
    const range = resolveDashboardRange({ range: "today" }, now);
    expect(range.start.toISOString()).toBe("2026-12-15T00:00:00.000Z");
    expect(range.end.toISOString()).toBe("2026-12-16T00:00:00.000Z");
  });

  it.each([["7d", 7], ["30d", 30], ["90d", 90]] as const)("calculates %s as complete UTC days including today", (preset, expected) => {
    const range = resolveDashboardRange({ range: preset }, now);
    expect((range.end.getTime() - range.start.getTime()) / 86_400_000).toBe(expected);
  });

  it("validates custom date requirements and calendar dates", () => {
    expect(dashboardQuerySchema.safeParse({ range: "custom" }).success).toBe(false);
    expect(dashboardQuerySchema.safeParse({ range: "custom", from: "2026-02-30", to: "2026-03-01" }).success).toBe(false);
    expect(dashboardQuerySchema.safeParse({ range: "custom", from: "2026-12-10", to: "2026-12-01" }).success).toBe(false);
    expect(dashboardQuerySchema.safeParse({ range: "custom", from: "2025-01-01", to: "2026-12-15" }).success).toBe(false);
  });

  it("returns an inclusive custom range as exclusive UTC end", () => {
    const parsed = dashboardQuerySchema.parse({ range: "custom", from: "2026-12-01", to: "2026-12-03" });
    const range = resolveDashboardRange(parsed, now);
    expect(range.start.toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect(range.end.toISOString()).toBe("2026-12-04T00:00:00.000Z");
  });
});

describe("dashboard analytics service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.lead.groupBy.mockResolvedValue([{ status: "NEW", _count: { _all: 2 } }, { status: "QUALIFIED", _count: { _all: 1 } }, { status: "CONVERTED", _count: { _all: 1 } }]);
    prismaMock.lead.findMany.mockResolvedValue([{ createdAt: new Date("2026-12-10T12:00:00Z") }]);
    prismaMock.deal.groupBy.mockResolvedValue([{ stage: "NEW_OPPORTUNITY", _count: { _all: 2 }, _sum: { estimatedValue: 900 } }]);
    prismaMock.deal.aggregate.mockResolvedValueOnce({ _count: { _all: 2 }, _sum: { estimatedValue: 900 } }).mockResolvedValueOnce({ _count: { _all: 1 }, _sum: { estimatedValue: 300 } });
    prismaMock.deal.findMany.mockResolvedValue([{ wonAt: new Date("2026-12-11T12:00:00Z"), estimatedValue: 300 }]);
    prismaMock.deal.count.mockResolvedValue(1);
    prismaMock.task.findMany.mockResolvedValue([{ status: "PENDING", dueDate: new Date("2026-12-10T12:00:00Z") }, { status: "COMPLETED", dueDate: new Date("2026-12-12T12:00:00Z") }]);
  });

  it("calculates lead, pipeline, closed deal, revenue, and task metrics from aggregates", async () => {
    const result = await dashboardService.getAnalytics(rep, { range: "30d" });
    expect(result.metrics).toMatchObject({ totalLeads: 4, newLeads: 2, qualifiedLeads: 1, activeDeals: 2, pipelineValue: 900, wonDeals: 1, wonRevenue: 300, lostDeals: 1, conversionRate: 50, pendingTasks: 1, completedTasks: 1 });
    expect(result.charts.pipelineByStage[0]).toMatchObject({ stage: "NEW_OPPORTUNITY", count: 2, value: 900 });
    expect(result.charts.revenueOverTime).toEqual([{ date: "2026-12-11", revenue: 300 }]);
  });

  it("scopes every representative lead, deal, and task query to the authenticated owner", async () => {
    await dashboardService.getAnalytics(rep, { range: "30d" });
    expect(prismaMock.lead.groupBy).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ assignedToId: rep.id, archivedAt: null }) }));
    expect(prismaMock.deal.aggregate).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ assignedToId: rep.id, archivedAt: null }) }));
    expect(prismaMock.task.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ assignedToId: rep.id }) }));
    expect(prismaMock.user.findMany).not.toHaveBeenCalled();
    expect(prismaMock.deal.count).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ assignedToId: rep.id, archivedAt: null }) }));
  });
});
