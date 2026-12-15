// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma/client";
import { signSessionCookieValue } from "@/lib/auth/session";
import { authService } from "@/services/auth.service";
import { resetRateLimiter } from "@/lib/auth/rate-limit";
import { GET as dealsGet, POST as dealsPost } from "@/app/api/deals/route";
import { GET as dealGet, PATCH as dealPatch } from "@/app/api/deals/[id]/route";
import { PATCH as stagePatch } from "@/app/api/deals/[id]/stage/route";

const envPath = path.resolve(process.cwd(), ".env");
if (!process.env.DATABASE_URL && fs.existsSync(envPath)) process.loadEnvFile(envPath);

describe("Phase 04 Deals API and pipeline history", () => {
  let adminCookie = "";
  let mayaCookie = "";
  let marcusCookie = "";
  let mayaId = "";
  let marcusId = "";
  let foreignLeadId = "";
  let dealId = "";

  beforeAll(async () => {
    resetRateLimiter();
    const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase() || "admin@nexoracrm.dev";
    const repPassword = process.env.SEED_REP_DEFAULT_PASSWORD || "SalesDemo!2026";
    const [admin, maya, marcus] = await Promise.all([
      authService.login({ email: adminEmail, password: process.env.SEED_ADMIN_PASSWORD || "AdminDemo!2026" }),
      authService.login({ email: "maya.lin@nexoracrm.dev", password: repPassword }),
      authService.login({ email: "marcus.cole@nexoracrm.dev", password: repPassword }),
    ]);
    adminCookie = signSessionCookieValue(admin.rawToken);
    mayaCookie = signSessionCookieValue(maya.rawToken);
    marcusCookie = signSessionCookieValue(marcus.rawToken);
    mayaId = maya.user.id;
    marcusId = marcus.user.id;
  });

  afterAll(async () => {
    if (dealId) await prisma.deal.deleteMany({ where: { id: dealId } });
    if (foreignLeadId) await prisma.lead.deleteMany({ where: { id: foreignLeadId } });
    await Promise.all([
      authService.logout(adminCookie),
      authService.logout(mayaCookie),
      authService.logout(marcusCookie),
    ]);
    await prisma.$disconnect();
  });

  it("creates deals with initial history, lists and filters them, and protects ownership and stage history", async () => {
    const invalidCreate = await dealsPost(new NextRequest("http://localhost:3000/api/deals", {
      method: "POST", headers: { "Content-Type": "application/json", cookie: `nexora_session=${adminCookie}` },
      body: JSON.stringify({ title: "Invalid amount", estimatedValue: -5 }),
    }));
    expect(invalidCreate.status).toBe(400);

    const foreignLead = await prisma.lead.create({
      data: { fullName: "Phase 04 Private Lead", email: `phase04-${Date.now()}@example.test`, assignedToId: marcusId },
      select: { id: true },
    });
    foreignLeadId = foreignLead.id;
    const hiddenRelationshipAttempt = await dealsPost(new NextRequest("http://localhost:3000/api/deals", {
      method: "POST", headers: { "Content-Type": "application/json", cookie: `nexora_session=${adminCookie}` },
      body: JSON.stringify({ title: "Must not expose private lead", estimatedValue: 1000, assignedToId: mayaId, leadId: foreignLeadId }),
    }));
    expect(hiddenRelationshipAttempt.status).toBe(403);

    const createdResponse = await dealsPost(new NextRequest("http://localhost:3000/api/deals", {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: `nexora_session=${adminCookie}` },
      body: JSON.stringify({
        title: "Phase 04 Pipeline Verification",
        estimatedValue: "42000.50",
        expectedCloseDate: "2027-04-30",
        stage: "NEW_OPPORTUNITY",
        assignedToId: mayaId,
      }),
    }));
    expect(createdResponse.status).toBe(201);
    const created = (await createdResponse.json()).data.deal;
    dealId = created.id;
    expect(Number(created.estimatedValue)).toBe(42000.5);
    expect(created.stageHistory).toHaveLength(1);
    expect(created.stageHistory[0]).toMatchObject({ fromStage: null, toStage: "NEW_OPPORTUNITY", changedBy: { id: expect.any(String) } });

    const listResponse = await dealsGet(new NextRequest(
      `http://localhost:3000/api/deals?search=Phase%2004%20Pipeline&stage=NEW_OPPORTUNITY&ownerId=${mayaId}&page=1&pageSize=5&sortBy=estimatedValue&sortOrder=desc`,
      { headers: { cookie: `nexora_session=${adminCookie}` } },
    ));
    expect(listResponse.status).toBe(200);
    expect((await listResponse.json()).data.deals.map((deal: { id: string }) => deal.id)).toContain(dealId);

    const [mayaList, marcusList, unauthorizedGet, unauthorizedStage] = await Promise.all([
      dealsGet(new NextRequest("http://localhost:3000/api/deals", { headers: { cookie: `nexora_session=${mayaCookie}` } })),
      dealsGet(new NextRequest("http://localhost:3000/api/deals?search=Phase%2004%20Pipeline", { headers: { cookie: `nexora_session=${marcusCookie}` } })),
      dealGet(new NextRequest(`http://localhost:3000/api/deals/${dealId}`, { headers: { cookie: `nexora_session=${marcusCookie}` } }), { params: Promise.resolve({ id: dealId }) }),
      stagePatch(new NextRequest(`http://localhost:3000/api/deals/${dealId}/stage`, {
        method: "PATCH", headers: { "Content-Type": "application/json", cookie: `nexora_session=${marcusCookie}` }, body: JSON.stringify({ stage: "WON" }),
      }), { params: Promise.resolve({ id: dealId }) }),
    ]);
    expect(mayaList.status).toBe(200);
    expect((await mayaList.json()).data.deals.map((deal: { id: string }) => deal.id)).toContain(dealId);
    expect(marcusList.status).toBe(200);
    expect((await marcusList.json()).data.deals).toHaveLength(0);
    expect(unauthorizedGet.status).toBe(403);
    expect(unauthorizedStage.status).toBe(403);

    const updateResponse = await dealPatch(new NextRequest(`http://localhost:3000/api/deals/${dealId}`, {
      method: "PATCH", headers: { "Content-Type": "application/json", cookie: `nexora_session=${mayaCookie}` },
      body: JSON.stringify({ title: "Phase 04 Pipeline Verification Updated" }),
    }), { params: Promise.resolve({ id: dealId }) });
    expect(updateResponse.status).toBe(200);

    const movedResponse = await stagePatch(new NextRequest(`http://localhost:3000/api/deals/${dealId}/stage`, {
      method: "PATCH", headers: { "Content-Type": "application/json", cookie: `nexora_session=${mayaCookie}` },
      body: JSON.stringify({ stage: "PROPOSAL" }),
    }), { params: Promise.resolve({ id: dealId }) });
    expect(movedResponse.status).toBe(200);
    const moved = (await movedResponse.json()).data.deal;
    expect(moved.stage).toBe("PROPOSAL");
    expect(moved.stageHistory).toHaveLength(2);
    expect(moved.stageHistory[0]).toMatchObject({ fromStage: "NEW_OPPORTUNITY", toStage: "PROPOSAL", changedBy: { id: mayaId } });
    expect(moved.stageHistory[0].changedAt).toBeTruthy();

    const unchangedResponse = await stagePatch(new NextRequest(`http://localhost:3000/api/deals/${dealId}/stage`, {
      method: "PATCH", headers: { "Content-Type": "application/json", cookie: `nexora_session=${mayaCookie}` },
      body: JSON.stringify({ stage: "PROPOSAL" }),
    }), { params: Promise.resolve({ id: dealId }) });
    expect(unchangedResponse.status).toBe(200);
    expect((await unchangedResponse.json()).data.deal.stageHistory).toHaveLength(2);

    const wonResponse = await stagePatch(new NextRequest(`http://localhost:3000/api/deals/${dealId}/stage`, {
      method: "PATCH", headers: { "Content-Type": "application/json", cookie: `nexora_session=${mayaCookie}` },
      body: JSON.stringify({ stage: "WON" }),
    }), { params: Promise.resolve({ id: dealId }) });
    expect(wonResponse.status).toBe(200);
    const won = (await wonResponse.json()).data.deal;
    expect(won.stage).toBe("WON");
    expect(won.wonAt).toBeTruthy();
    expect(won.stageHistory).toHaveLength(3);

    const invalidResponse = await stagePatch(new NextRequest(`http://localhost:3000/api/deals/${dealId}/stage`, {
      method: "PATCH", headers: { "Content-Type": "application/json", cookie: `nexora_session=${mayaCookie}` },
      body: JSON.stringify({ stage: "UNKNOWN" }),
    }), { params: Promise.resolve({ id: dealId }) });
    expect(invalidResponse.status).toBe(400);
  });
});
