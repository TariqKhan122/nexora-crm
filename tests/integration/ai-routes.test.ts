import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { UnauthorizedError, ForbiddenError } from "@/lib/api/errors";
import { resetRateLimiter } from "@/lib/auth/rate-limit";
import type { AuthenticatedUser } from "@/lib/permissions/rbac";

const { auth, ai } = vi.hoisted(() => ({
  auth: { require: vi.fn(), origin: vi.fn() },
  ai: { summary: vi.fn(), draft: vi.fn() },
}));
vi.mock("@/lib/auth/session", () => ({ requireRequestUser: auth.require }));
vi.mock("@/lib/auth/csrf", () => ({ assertSameOrigin: auth.origin }));
vi.mock("@/services/ai.service", () => ({ aiService: { generateLeadSummary: ai.summary, generateLeadEmailDraft: ai.draft } }));

import { POST as summaryRoute } from "@/app/api/ai/leads/[id]/summary/route";
import { POST as emailDraftRoute } from "@/app/api/ai/leads/[id]/email-draft/route";

const rep: AuthenticatedUser = { id: "rep_1", name: "Morgan", email: "morgan@example.test", role: "SALES_REP", isActive: true, createdAt: new Date(), updatedAt: new Date() };
const request = (body: unknown) => new NextRequest("http://localhost/api/ai/leads/lead_1/summary", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

describe("AI routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetRateLimiter();
    auth.require.mockResolvedValue(rep);
    auth.origin.mockReturnValue(undefined);
    ai.summary.mockResolvedValue({ facts: [], opportunities: [], missingInformation: [], suggestedNextActions: [] });
    ai.draft.mockResolvedValue({ subject: "Hello", body: "Draft" });
  });

  it("requires authentication and does not call AI for anonymous requests", async () => {
    auth.require.mockRejectedValue(new UnauthorizedError());
    const response = await summaryRoute(request({}), { params: Promise.resolve({ id: "lead_1" }) });
    expect(response.status).toBe(401);
    expect(ai.summary).not.toHaveBeenCalled();
  });

  it("validates both request bodies before invoking the service", async () => {
    const summaryResponse = await summaryRoute(request({ customerNotes: "fake context" }), { params: Promise.resolve({ id: "lead_1" }) });
    expect(summaryResponse.status).toBe(400);
    const draftResponse = await emailDraftRoute(request({ type: "SEND_EMAIL" }), { params: Promise.resolve({ id: "lead_1" }) });
    expect(draftResponse.status).toBe(400);
    expect(ai.summary).not.toHaveBeenCalled();
    expect(ai.draft).not.toHaveBeenCalled();
  });

  it("forwards the authenticated owner to the authorization service and returns structured results", async () => {
    const response = await summaryRoute(request({}), { params: Promise.resolve({ id: "lead_1" }) });
    expect(response.status).toBe(200);
    expect(ai.summary).toHaveBeenCalledWith(rep, "lead_1");
    expect(await response.json()).toMatchObject({ data: { summary: { facts: [] } } });
  });

  it("passes access failures through the standard safe error response", async () => {
    ai.draft.mockRejectedValue(new ForbiddenError());
    const response = await emailDraftRoute(request({ type: "FOLLOW_UP" }), { params: Promise.resolve({ id: "lead_1" }) });
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ error: { code: "FORBIDDEN" } });
  });

  it("limits repeated provider requests per authenticated user", async () => {
    let response: Response | undefined;
    for (let index = 0; index < 9; index += 1) {
      response = await summaryRoute(request({}), { params: Promise.resolve({ id: "lead_1" }) });
    }
    expect(response?.status).toBe(429);
    expect(response?.headers.get("Retry-After")).toBeTruthy();
    expect(ai.summary).toHaveBeenCalledTimes(8);
  });
});
