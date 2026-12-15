import { beforeEach, describe, expect, it, vi } from "vitest";
import { createDealSchema, listDealsQuerySchema, updateDealSchema } from "@/lib/validations/crm";
import { ForbiddenError } from "@/lib/api/errors";
import type { AuthenticatedUser } from "@/lib/permissions/rbac";

const { deals, companies, contacts, leads, users } = vi.hoisted(() => ({
  deals: { list: vi.fn(), findByIdForActor: vi.fn(), findForUpdate: vi.fn(), existsById: vi.fn(), create: vi.fn(), update: vi.fn(), transitionStage: vi.fn() },
  companies: { findByIdForActor: vi.fn(), existsById: vi.fn(), canAccessById: vi.fn() },
  contacts: { findByIdForActor: vi.fn(), existsById: vi.fn(), canAccessById: vi.fn() },
  leads: { findRawById: vi.fn() },
  users: { findSafeById: vi.fn() },
}));

vi.mock("@/repositories/deal.repo", () => ({ dealRepository: deals }));
vi.mock("@/repositories/company.repo", () => ({ companyRepository: companies }));
vi.mock("@/repositories/contact.repo", () => ({ contactRepository: contacts }));
vi.mock("@/repositories/lead.repo", () => ({ leadRepository: leads }));
vi.mock("@/repositories/user.repo", () => ({ userRepository: users }));

import { dealService } from "@/services/deal.service";

const rep: AuthenticatedUser = {
  id: "rep_1", name: "Maya Lin", email: "maya@example.test", role: "SALES_REP",
  isActive: true, createdAt: new Date(), updatedAt: new Date(),
};
const admin: AuthenticatedUser = { ...rep, id: "admin_1", role: "ADMIN", name: "Alex Admin" };

describe("Deal validation", () => {
  it("accepts valid deal details and defaults its stage", () => {
    expect(createDealSchema.parse({ title: "Annual contract", estimatedValue: "1250.50" })).toMatchObject({
      title: "Annual contract", estimatedValue: 1250.5, stage: "NEW_OPPORTUNITY",
    });
  });

  it("rejects negative, over-precision, malformed values, invalid dates, and unknown stages", () => {
    for (const estimatedValue of ["-2", "1.999", "not money"]) {
      expect(() => createDealSchema.parse({ title: "Test deal", estimatedValue })).toThrow();
    }
    expect(() => createDealSchema.parse({ title: "Test deal", estimatedValue: 10, expectedCloseDate: "2026-02-31" })).toThrow();
    expect(() => createDealSchema.parse({ title: "Test deal", estimatedValue: 10, stage: "PENDING" })).toThrow();
  });

  it("uses an explicit sort allowlist and validates expected close filters", () => {
    expect(() => listDealsQuerySchema.parse({ sortBy: "passwordHash" })).toThrow();
    expect(() => listDealsQuerySchema.parse({ expectedCloseFrom: "yesterday" })).toThrow();
    expect(listDealsQuerySchema.parse({ page: "2", pageSize: "20", sortBy: "estimatedValue" })).toMatchObject({ page: 2, pageSize: 20 });
  });

  it("preserves omitted PATCH properties and accepts explicit nullable values", () => {
    expect(updateDealSchema.parse({ title: "Renewal" })).toEqual({ title: "Renewal" });
    expect(updateDealSchema.parse({ expectedCloseDate: null, leadId: null })).toEqual({ expectedCloseDate: null, leadId: null });
    expect(() => updateDealSchema.parse({ stage: "WON" })).toThrow();
  });
});

describe("Deal service ownership and operations", () => {
  beforeEach(() => vi.clearAllMocks());

  it("creates a deal owned by its representative and delegates initial history creation", async () => {
    deals.create.mockResolvedValue({ lead: null, company: null, contact: null, id: "deal_1" });
    await dealService.createDeal(rep, { title: "Annual contract", estimatedValue: 1200 });
    expect(deals.create).toHaveBeenCalledWith(expect.objectContaining({ assignedToId: rep.id, actorId: rep.id, stage: "NEW_OPPORTUNITY" }));
  });

  it("prevents a representative from assigning a deal to another user", async () => {
    await expect(dealService.createDeal(rep, { title: "Annual contract", estimatedValue: 1200, assignedToId: "rep_2" })).rejects.toThrow(ForbiddenError);
    expect(deals.create).not.toHaveBeenCalled();
  });

  it("does not write omitted fields during a partial update", async () => {
    deals.findForUpdate.mockResolvedValue({ id: "deal_1", assignedToId: rep.id, leadId: null, companyId: null, contactId: null, archivedAt: null });
    deals.update.mockResolvedValue({ lead: null, company: null, contact: null, id: "deal_1" });
    await dealService.updateDeal(rep, "deal_1", { title: "Renewal" });
    expect(deals.update).toHaveBeenCalledWith("deal_1", { title: "Renewal" });
  });

  it("validates nested company access for the deal owner", async () => {
    companies.findByIdForActor.mockResolvedValue(null);
    companies.existsById.mockResolvedValue({ id: "company_other" });
    await expect(dealService.createDeal(rep, { title: "Annual contract", estimatedValue: 1200, companyId: "company_other" })).rejects.toThrow(ForbiddenError);
    expect(deals.create).not.toHaveBeenCalled();
  });

  it("routes stage changes through the transition operation with actor identity", async () => {
    deals.transitionStage.mockResolvedValue({ lead: null, company: null, contact: null, id: "deal_1" });
    await dealService.transitionDealStage(rep, "deal_1", { stage: "WON" });
    expect(deals.transitionStage).toHaveBeenCalledWith("deal_1", "WON", rep);
  });

  it("allows an administrator to assign an active representative", async () => {
    users.findSafeById.mockResolvedValue({ ...rep, isActive: true });
    deals.create.mockResolvedValue({ lead: null, company: null, contact: null, id: "deal_2" });
    await dealService.createDeal(admin, { title: "Enterprise rollout", estimatedValue: 50000, assignedToId: rep.id });
    expect(deals.create).toHaveBeenCalledWith(expect.objectContaining({ assignedToId: rep.id, actorId: admin.id }));
  });
});
