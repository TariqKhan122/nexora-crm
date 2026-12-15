import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AuthenticatedUser } from "@/lib/permissions/rbac";
import { ConflictError } from "@/lib/api/errors";

const { prismaMock, tx } = vi.hoisted(() => {
  const txMock = {
    deal: { create: vi.fn(), findUniqueOrThrow: vi.fn(), findFirst: vi.fn(), updateMany: vi.fn() },
    dealStageHistory: { create: vi.fn() },
  };
  return { tx: txMock, prismaMock: { $transaction: vi.fn() } };
});

vi.mock("@/lib/prisma/client", () => ({ prisma: prismaMock }));
import { dealRepository } from "@/repositories/deal.repo";

const actor: AuthenticatedUser = {
  id: "rep_1", name: "Maya Lin", email: "maya@example.test", role: "SALES_REP",
  isActive: true, createdAt: new Date(), updatedAt: new Date(),
};

describe("Deal repository stage history transactions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prismaMock.$transaction.mockImplementation((callback: (arg: typeof tx) => unknown) => callback(tx));
  });

  it("creates the deal and its initial history entry in one transaction", async () => {
    tx.deal.create.mockResolvedValue({ id: "deal_1" });
    tx.dealStageHistory.create.mockResolvedValue({ id: "history_1" });
    tx.deal.findUniqueOrThrow.mockResolvedValue({ id: "deal_1" });
    await dealRepository.create({
      title: "Annual contract", estimatedValue: 5000, expectedCloseDate: null,
      stage: "NEW_OPPORTUNITY", assignedToId: actor.id, leadId: null,
      companyId: null, contactId: null, actorId: actor.id,
    });
    expect(prismaMock.$transaction).toHaveBeenCalledOnce();
    expect(tx.dealStageHistory.create).toHaveBeenCalledWith({ data: expect.objectContaining({ dealId: "deal_1", fromStage: null, toStage: "NEW_OPPORTUNITY", changedById: actor.id }) });
    expect(tx.deal.create.mock.invocationCallOrder[0]).toBeLessThan(tx.dealStageHistory.create.mock.invocationCallOrder[0]);
  });

  it("records an actual stage change and skips history for an unchanged stage", async () => {
    tx.deal.findFirst.mockResolvedValueOnce({ id: "deal_1", stage: "PROPOSAL" }).mockResolvedValueOnce({ id: "deal_1", stage: "WON" });
    tx.deal.updateMany.mockResolvedValue({ count: 1 });
    tx.dealStageHistory.create.mockResolvedValue({ id: "history_2" });
    await dealRepository.transitionStage("deal_1", "WON", actor);
    expect(tx.deal.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: "deal_1", stage: "PROPOSAL", archivedAt: null, assignedToId: actor.id },
      data: expect.objectContaining({ stage: "WON", wonAt: expect.any(Date), lostAt: null }),
    }));
    expect(tx.dealStageHistory.create).toHaveBeenCalledWith({ data: expect.objectContaining({ fromStage: "PROPOSAL", toStage: "WON", changedById: actor.id }) });

    vi.clearAllMocks();
    prismaMock.$transaction.mockImplementation((callback: (arg: typeof tx) => unknown) => callback(tx));
    tx.deal.findFirst.mockResolvedValue({ id: "deal_1", stage: "WON" });
    tx.dealStageHistory.create.mockResolvedValue({ id: "unused" });
    await dealRepository.transitionStage("deal_1", "WON", actor);
    expect(tx.deal.updateMany).not.toHaveBeenCalled();
    expect(tx.dealStageHistory.create).not.toHaveBeenCalled();
  });

  it("aborts history creation if the conditional deal update fails", async () => {
    tx.deal.findFirst.mockResolvedValue({ id: "deal_1", stage: "PROPOSAL" });
    tx.deal.updateMany.mockResolvedValue({ count: 0 });
    await expect(dealRepository.transitionStage("deal_1", "WON", actor)).rejects.toThrow(ConflictError);
    expect(tx.dealStageHistory.create).not.toHaveBeenCalled();
  });

  it("prevents stage changes to archived deals", async () => {
    tx.deal.findFirst.mockResolvedValue({ id: "deal_1", stage: "PROPOSAL", archivedAt: new Date() });
    await expect(dealRepository.transitionStage("deal_1", "WON", actor)).rejects.toThrow("Archived deals cannot change stage");
    expect(tx.deal.updateMany).not.toHaveBeenCalled();
    expect(tx.dealStageHistory.create).not.toHaveBeenCalled();
  });

  it("propagates history persistence failures so the surrounding transaction rolls back", async () => {
    tx.deal.create.mockResolvedValue({ id: "deal_2" });
    tx.dealStageHistory.create.mockRejectedValue(new Error("write failed"));
    await expect(dealRepository.create({
      title: "New deal", estimatedValue: 1, expectedCloseDate: null,
      stage: "NEW_OPPORTUNITY", assignedToId: actor.id, leadId: null,
      companyId: null, contactId: null, actorId: actor.id,
    })).rejects.toThrow("write failed");
    expect(tx.deal.findUniqueOrThrow).not.toHaveBeenCalled();
  });
});
