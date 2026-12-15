// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma/client";
import { authService } from "@/services/auth.service";
import { signSessionCookieValue } from "@/lib/auth/session";
import { resetRateLimiter } from "@/lib/auth/rate-limit";
import { GET as leadsGet, POST as leadsPost } from "@/app/api/leads/route";
import {
  GET as leadByIdGet,
  PATCH as leadByIdPatch,
  DELETE as leadByIdDelete,
} from "@/app/api/leads/[id]/route";
import {
  GET as companiesGet,
  POST as companiesPost,
} from "@/app/api/companies/route";
import {
  GET as companyByIdGet,
  PATCH as companyByIdPatch,
  DELETE as companyByIdDelete,
} from "@/app/api/companies/[id]/route";
import {
  GET as contactsGet,
  POST as contactsPost,
} from "@/app/api/contacts/route";
import {
  GET as contactByIdGet,
  PATCH as contactByIdPatch,
  DELETE as contactByIdDelete,
} from "@/app/api/contacts/[id]/route";

const envPath = path.resolve(process.cwd(), ".env");
if (!process.env.DATABASE_URL && fs.existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

describe("Phase 03 Live PostgreSQL CRM API Integration", () => {
  let adminCookie = "";
  let mayaCookie = "";
  let marcusCookie = "";
  let mayaId = "";
  let marcusId = "";

  const createdLeadIds: string[] = [];
  const createdContactIds: string[] = [];
  const createdCompanyIds: string[] = [];

  beforeAll(async () => {
    resetRateLimiter();
    const adminEmail =
      process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase() ||
      "admin@nexoracrm.dev";
    const adminPassword = process.env.SEED_ADMIN_PASSWORD || "AdminDemo!2026";
    const repPassword = process.env.SEED_REP_DEFAULT_PASSWORD || "SalesDemo!2026";

    const [adminSession, mayaSession, marcusSession] = await Promise.all([
      authService.login({ email: adminEmail, password: adminPassword }),
      authService.login({ email: "maya.lin@nexoracrm.dev", password: repPassword }),
      authService.login({
        email: "marcus.cole@nexoracrm.dev",
        password: repPassword,
      }),
    ]);

    adminCookie = signSessionCookieValue(adminSession.rawToken);
    mayaCookie = signSessionCookieValue(mayaSession.rawToken);
    marcusCookie = signSessionCookieValue(marcusSession.rawToken);
    mayaId = mayaSession.user.id;
    marcusId = marcusSession.user.id;
  });

  afterAll(async () => {
    if (createdLeadIds.length > 0) {
      await prisma.lead.deleteMany({ where: { id: { in: createdLeadIds } } });
    }
    if (createdContactIds.length > 0) {
      await prisma.contact.deleteMany({
        where: { id: { in: createdContactIds } },
      });
    }
    if (createdCompanyIds.length > 0) {
      await prisma.company.deleteMany({
        where: { id: { in: createdCompanyIds } },
      });
    }

    await Promise.all([
      authService.logout(adminCookie),
      authService.logout(mayaCookie),
      authService.logout(marcusCookie),
    ]);
    await prisma.$disconnect();
  });

  it("rejects unauthenticated access to Leads, Companies, and Contacts endpoints with 401", async () => {
    const [lRes, cRes, coRes] = await Promise.all([
      leadsGet(new NextRequest("http://localhost:3000/api/leads")),
      companiesGet(new NextRequest("http://localhost:3000/api/companies")),
      contactsGet(new NextRequest("http://localhost:3000/api/contacts")),
    ]);

    expect(lRes.status).toBe(401);
    expect(cRes.status).toBe(401);
    expect(coRes.status).toBe(401);
  });

  it("supports Company, Contact, and Lead CRUD with search, filtering, pagination, and sorting", async () => {
    // 1. Admin creates a Company
    const createCompanyReq = new NextRequest(
      "http://localhost:3000/api/companies",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: `nexora_session=${adminCookie}`,
        },
        body: JSON.stringify({
          name: "Phase03 Test Corp",
          website: "phase03.example.com",
          industry: "Enterprise SaaS",
        }),
      }
    );
    const compRes = await companiesPost(createCompanyReq);
    expect(compRes.status).toBe(201);
    const compJson = await compRes.json();
    const companyId = compJson.data.company.id as string;
    createdCompanyIds.push(companyId);
    expect(compJson.data.company.website).toBe("https://phase03.example.com");

    // 2. Admin creates a Contact linked to the Company
    const createContactReq = new NextRequest(
      "http://localhost:3000/api/contacts",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          cookie: `nexora_session=${adminCookie}`,
        },
        body: JSON.stringify({
          name: "Phase03 Contact",
          email: "p3.contact@phase03.example.com",
          phone: "+1-555-9900",
          companyId,
        }),
      }
    );
    const contRes = await contactsPost(createContactReq);
    expect(contRes.status).toBe(201);
    const contJson = await contRes.json();
    const contactId = contJson.data.contact.id as string;
    createdContactIds.push(contactId);

    // 3. Admin creates a Lead assigned to Maya Lin
    const createLeadReq = new NextRequest("http://localhost:3000/api/leads", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        cookie: `nexora_session=${adminCookie}`,
      },
      body: JSON.stringify({
        fullName: "Zed Phase03 Lead",
        email: "zed.p3@phase03.example.com",
        companyId,
        contactId,
        source: "REFERRAL",
        status: "CONTACTED",
        priority: "HIGH",
        assignedToId: mayaId,
        notes: "Phase 03 integration verification lead.",
      }),
    });
    const leadRes = await leadsPost(createLeadReq);
    expect(leadRes.status).toBe(201);
    const leadJson = await leadRes.json();
    const leadId = leadJson.data.lead.id as string;
    createdLeadIds.push(leadId);

    // 4. Search, filter, paginate, and sort Leads
    const searchReq = new NextRequest(
      `http://localhost:3000/api/leads?search=zed.p3&status=CONTACTED&source=REFERRAL&ownerId=${mayaId}&page=1&pageSize=5&sortBy=fullName&sortOrder=asc`,
      { headers: { cookie: `nexora_session=${adminCookie}` } }
    );
    const searchRes = await leadsGet(searchReq);
    expect(searchRes.status).toBe(200);
    const searchJson = await searchRes.json();
    expect(searchJson.data.leads).toHaveLength(1);
    expect(searchJson.data.leads[0].id).toBe(leadId);
    expect(searchJson.meta.pagination.total).toBe(1);

    // 5. Company cannot be deleted while Contact & Lead still reference it
    const unsafeCompDeleteRes = await companyByIdDelete(
      new NextRequest(`http://localhost:3000/api/companies/${companyId}`, {
        method: "DELETE",
        headers: { cookie: `nexora_session=${adminCookie}` },
      }),
      { params: Promise.resolve({ id: companyId }) }
    );
    expect(unsafeCompDeleteRes.status).toBe(409);

    // 6. Maya updates her own lead
    const mayaPatchRes = await leadByIdPatch(
      new NextRequest(`http://localhost:3000/api/leads/${leadId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          cookie: `nexora_session=${mayaCookie}`,
        },
        body: JSON.stringify({ priority: "MEDIUM" }),
      }),
      { params: Promise.resolve({ id: leadId }) }
    );
    expect(mayaPatchRes.status).toBe(200);
    const mayaPatchJson = await mayaPatchRes.json();
    expect(mayaPatchJson.data.lead.priority).toBe("MEDIUM");

    // 7. Marcus (another Sales Rep) CANNOT access Maya's lead, exclusive company, or exclusive contact via ID manipulation
    const [
      marcusLeadRes,
      marcusCompRes,
      marcusContRes,
      marcusFilterRes,
      marcusCompanySearchRes,
      marcusContactSearchRes,
    ] =
      await Promise.all([
        leadByIdGet(
          new NextRequest(`http://localhost:3000/api/leads/${leadId}`, {
            headers: { cookie: `nexora_session=${marcusCookie}` },
          }),
          { params: Promise.resolve({ id: leadId }) }
        ),
        companyByIdGet(
          new NextRequest(`http://localhost:3000/api/companies/${companyId}`, {
            headers: { cookie: `nexora_session=${marcusCookie}` },
          }),
          { params: Promise.resolve({ id: companyId }) }
        ),
        contactByIdGet(
          new NextRequest(`http://localhost:3000/api/contacts/${contactId}`, {
            headers: { cookie: `nexora_session=${marcusCookie}` },
          }),
          { params: Promise.resolve({ id: contactId }) }
        ),
        leadsGet(
          new NextRequest(
            `http://localhost:3000/api/leads?ownerId=${mayaId}`,
            { headers: { cookie: `nexora_session=${marcusCookie}` } }
          )
        ),
        companiesGet(
          new NextRequest(
            "http://localhost:3000/api/companies?search=Phase03%20Test%20Corp",
            { headers: { cookie: `nexora_session=${marcusCookie}` } }
          )
        ),
        contactsGet(
          new NextRequest(
            "http://localhost:3000/api/contacts?search=p3.contact%40phase03.example.com",
            { headers: { cookie: `nexora_session=${marcusCookie}` } }
          )
        ),
      ]);

    expect(marcusLeadRes.status).toBe(403);
    expect(marcusCompRes.status).toBe(403);
    expect(marcusContRes.status).toBe(403);
    expect(marcusFilterRes.status).toBe(403);
    expect(marcusCompanySearchRes.status).toBe(200);
    expect((await marcusCompanySearchRes.json()).data.companies).toHaveLength(0);
    expect(marcusContactSearchRes.status).toBe(200);
    expect((await marcusContactSearchRes.json()).data.contacts).toHaveLength(0);
    expect(marcusId).not.toBe(mayaId);

    // 8. Admin updates Contact & Company, archives Lead, then safely deletes in dependency order
    const updContactRes = await contactByIdPatch(
      new NextRequest(`http://localhost:3000/api/contacts/${contactId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          cookie: `nexora_session=${adminCookie}`,
        },
        body: JSON.stringify({ name: "Phase03 Contact Updated" }),
      }),
      { params: Promise.resolve({ id: contactId }) }
    );
    expect(updContactRes.status).toBe(200);

    const updCompanyRes = await companyByIdPatch(
      new NextRequest(`http://localhost:3000/api/companies/${companyId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          cookie: `nexora_session=${adminCookie}`,
        },
        body: JSON.stringify({ industry: "B2B SaaS" }),
      }),
      { params: Promise.resolve({ id: companyId }) }
    );
    expect(updCompanyRes.status).toBe(200);

    const archiveLeadRes = await leadByIdPatch(
      new NextRequest(`http://localhost:3000/api/leads/${leadId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          cookie: `nexora_session=${adminCookie}`,
        },
        body: JSON.stringify({ archived: true }),
      }),
      { params: Promise.resolve({ id: leadId }) }
    );
    expect(archiveLeadRes.status).toBe(200);

    const delLeadRes = await leadByIdDelete(
      new NextRequest(`http://localhost:3000/api/leads/${leadId}`, {
        method: "DELETE",
        headers: { cookie: `nexora_session=${adminCookie}` },
      }),
      { params: Promise.resolve({ id: leadId }) }
    );
    expect(delLeadRes.status).toBe(200);

    const delContactRes = await contactByIdDelete(
      new NextRequest(`http://localhost:3000/api/contacts/${contactId}`, {
        method: "DELETE",
        headers: { cookie: `nexora_session=${adminCookie}` },
      }),
      { params: Promise.resolve({ id: contactId }) }
    );
    expect(delContactRes.status).toBe(200);

    const delCompanyRes = await companyByIdDelete(
      new NextRequest(`http://localhost:3000/api/companies/${companyId}`, {
        method: "DELETE",
        headers: { cookie: `nexora_session=${adminCookie}` },
      }),
      { params: Promise.resolve({ id: companyId }) }
    );
    expect(delCompanyRes.status).toBe(200);
  });

  it("blocks deleting a seeded lead that has linked deals or tasks with 409", async () => {
    const seededLeadWithDeal = await prisma.lead.findFirst({
      where: { deals: { some: {} } },
      select: { id: true },
    });
    expect(seededLeadWithDeal).toBeTruthy();

    const delRes = await leadByIdDelete(
      new NextRequest(
        `http://localhost:3000/api/leads/${seededLeadWithDeal!.id}`,
        {
          method: "DELETE",
          headers: { cookie: `nexora_session=${adminCookie}` },
        }
      ),
      { params: Promise.resolve({ id: seededLeadWithDeal!.id }) }
    );
    expect(delRes.status).toBe(409);
  });
});
