// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma/client";
import { signSessionCookieValue } from "@/lib/auth/session";
import { authService } from "@/services/auth.service";
import { resetRateLimiter } from "@/lib/auth/rate-limit";
import { GET as tasksGet, POST as tasksPost } from "@/app/api/tasks/route";
import { GET as taskGet, PATCH as taskPatch } from "@/app/api/tasks/[id]/route";
import { PATCH as taskStatusPatch } from "@/app/api/tasks/[id]/status/route";
import { GET as activitiesGet, POST as activitiesPost } from "@/app/api/activities/route";

const envPath = path.resolve(process.cwd(), ".env");
if (!process.env.DATABASE_URL && fs.existsSync(envPath)) process.loadEnvFile(envPath);

describe("Phase 05 task and activity APIs", () => {
  let adminCookie = "";
  let mayaCookie = "";
  let marcusCookie = "";
  let mayaId = "";
  let marcusId = "";
  const taskIds: string[] = [];
  const activityIds: string[] = [];
  const leadIds: string[] = [];
  const contactIds: string[] = [];
  const dealIds: string[] = [];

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
    if (activityIds.length) await prisma.activity.deleteMany({ where: { id: { in: activityIds } } });
    if (taskIds.length) await prisma.task.deleteMany({ where: { id: { in: taskIds } } });
    if (dealIds.length) await prisma.deal.deleteMany({ where: { id: { in: dealIds } } });
    if (leadIds.length) await prisma.lead.deleteMany({ where: { id: { in: leadIds } } });
    if (contactIds.length) await prisma.contact.deleteMany({ where: { id: { in: contactIds } } });
    await Promise.all([authService.logout(adminCookie), authService.logout(mayaCookie), authService.logout(marcusCookie)]);
    await prisma.$disconnect();
  });

  it("manages assigned tasks and chronologically scoped activities", async () => {
    const [mayaContact, marcusContact] = await Promise.all([
      prisma.contact.create({ data: { name: "Phase05 Maya Contact", email: `p5-maya-${Date.now()}@example.test` }, select: { id: true } }),
      prisma.contact.create({ data: { name: "Phase05 Marcus Contact", email: `p5-marcus-${Date.now()}@example.test` }, select: { id: true } }),
    ]);
    contactIds.push(mayaContact.id, marcusContact.id);
    const [mayaLead, marcusLead] = await Promise.all([
      prisma.lead.create({ data: { fullName: "Phase05 Maya Lead", email: `p5-maya-lead-${Date.now()}@example.test`, assignedToId: mayaId, contactId: mayaContact.id }, select: { id: true } }),
      prisma.lead.create({ data: { fullName: "Phase05 Marcus Lead", email: `p5-marcus-lead-${Date.now()}@example.test`, assignedToId: marcusId, contactId: marcusContact.id }, select: { id: true } }),
    ]);
    leadIds.push(mayaLead.id, marcusLead.id);
    const mayaDeal = await prisma.deal.create({ data: { title: "Phase05 Maya Deal", estimatedValue: 9000, assignedToId: mayaId }, select: { id: true } });
    dealIds.push(mayaDeal.id);

    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const createTask = async (title: string, dueDate: string, cookie = mayaCookie) => tasksPost(new NextRequest("http://localhost:3000/api/tasks", {
      method: "POST", headers: { "Content-Type": "application/json", cookie: `nexora_session=${cookie}` },
      body: JSON.stringify({ title, dueDate, leadId: mayaLead.id }),
    }));
    const upcomingResponse = await createTask("Phase05 Upcoming Follow Up", tomorrow);
    expect(upcomingResponse.status).toBe(201);
    const upcoming = (await upcomingResponse.json()).data.task;
    taskIds.push(upcoming.id);
    expect(upcoming.assignedTo.id).toBe(mayaId);

    const overdueResponse = await createTask("Phase05 Overdue Follow Up", yesterday);
    expect(overdueResponse.status).toBe(201);
    const overdue = (await overdueResponse.json()).data.task;
    taskIds.push(overdue.id);
    expect(new Date(overdue.dueDate).getTime()).toBeLessThan(Date.now());

    const [upcomingList, overdueList, unauthorizedTask, invalidCombination] = await Promise.all([
      tasksGet(new NextRequest("http://localhost:3000/api/tasks?bucket=upcoming", { headers: { cookie: `nexora_session=${mayaCookie}` } })),
      tasksGet(new NextRequest("http://localhost:3000/api/tasks?bucket=overdue", { headers: { cookie: `nexora_session=${mayaCookie}` } })),
      taskGet(new NextRequest(`http://localhost:3000/api/tasks/${upcoming.id}`, { headers: { cookie: `nexora_session=${marcusCookie}` } }), { params: Promise.resolve({ id: upcoming.id }) }),
      tasksPost(new NextRequest("http://localhost:3000/api/tasks", { method: "POST", headers: { "Content-Type": "application/json", cookie: `nexora_session=${mayaCookie}` }, body: JSON.stringify({ title: "Invalid relations", dueDate: tomorrow, leadId: mayaLead.id, dealId: mayaDeal.id }) })),
    ]);
    const upcomingJson = await upcomingList.json();
    const overdueJson = await overdueList.json();
    expect(upcomingJson.data.tasks.map((task: { id: string }) => task.id)).toContain(upcoming.id);
    expect(overdueJson.data.tasks.map((task: { id: string }) => task.id)).toContain(overdue.id);
    expect(overdueJson.data.summary.overdue).toBeGreaterThan(0);
    expect(unauthorizedTask.status).toBe(403);
    expect(invalidCombination.status).toBe(400);

    const updateTaskResponse = await taskPatch(new NextRequest(`http://localhost:3000/api/tasks/${upcoming.id}`, {
      method: "PATCH", headers: { "Content-Type": "application/json", cookie: `nexora_session=${mayaCookie}` }, body: JSON.stringify({ title: "Phase05 Updated Follow Up" }),
    }), { params: Promise.resolve({ id: upcoming.id }) });
    expect(updateTaskResponse.status).toBe(200);
    expect((await updateTaskResponse.json()).data.task.dueDate).toBe(upcoming.dueDate);

    const completedResponse = await taskStatusPatch(new NextRequest(`http://localhost:3000/api/tasks/${upcoming.id}/status`, {
      method: "PATCH", headers: { "Content-Type": "application/json", cookie: `nexora_session=${mayaCookie}` }, body: JSON.stringify({ status: "COMPLETED" }),
    }), { params: Promise.resolve({ id: upcoming.id }) });
    expect(completedResponse.status).toBe(200);
    expect((await completedResponse.json()).data.task.completedAt).toBeTruthy();
    const cancelledResponse = await taskStatusPatch(new NextRequest(`http://localhost:3000/api/tasks/${upcoming.id}/status`, {
      method: "PATCH", headers: { "Content-Type": "application/json", cookie: `nexora_session=${mayaCookie}` }, body: JSON.stringify({ status: "CANCELLED" }),
    }), { params: Promise.resolve({ id: upcoming.id }) });
    expect((await cancelledResponse.json()).data.task.completedAt).toBeNull();

    const leadActivity = await activitiesPost(new NextRequest("http://localhost:3000/api/activities", {
      method: "POST", headers: { "Content-Type": "application/json", cookie: `nexora_session=${mayaCookie}` }, body: JSON.stringify({ type: "CALL", content: "Discussed next steps", leadId: mayaLead.id }),
    }));
    expect(leadActivity.status).toBe(201);
    const activityOne = (await leadActivity.json()).data.activity;
    activityIds.push(activityOne.id);
    expect(activityOne.createdBy.id).toBe(mayaId);

    const dealActivity = await activitiesPost(new NextRequest("http://localhost:3000/api/activities", {
      method: "POST", headers: { "Content-Type": "application/json", cookie: `nexora_session=${mayaCookie}` }, body: JSON.stringify({ type: "MEETING", content: "Reviewed pricing", dealId: mayaDeal.id }),
    }));
    expect(dealActivity.status).toBe(201);
    activityIds.push((await dealActivity.json()).data.activity.id);

    const contactActivity = await activitiesPost(new NextRequest("http://localhost:3000/api/activities", {
      method: "POST", headers: { "Content-Type": "application/json", cookie: `nexora_session=${marcusCookie}` }, body: JSON.stringify({ content: "Contact requested a callback", contactId: marcusContact.id }),
    }));
    expect(contactActivity.status).toBe(201);
    activityIds.push((await contactActivity.json()).data.activity.id);

    const [leadTimeline, dealTimeline, contactTimeline, hiddenContactTimeline, hiddenLeadActivity] = await Promise.all([
      activitiesGet(new NextRequest(`http://localhost:3000/api/activities?leadId=${mayaLead.id}`, { headers: { cookie: `nexora_session=${mayaCookie}` } })),
      activitiesGet(new NextRequest(`http://localhost:3000/api/activities?dealId=${mayaDeal.id}`, { headers: { cookie: `nexora_session=${mayaCookie}` } })),
      activitiesGet(new NextRequest(`http://localhost:3000/api/activities?contactId=${marcusContact.id}`, { headers: { cookie: `nexora_session=${marcusCookie}` } })),
      activitiesGet(new NextRequest(`http://localhost:3000/api/activities?contactId=${marcusContact.id}`, { headers: { cookie: `nexora_session=${mayaCookie}` } })),
      activitiesPost(new NextRequest("http://localhost:3000/api/activities", { method: "POST", headers: { "Content-Type": "application/json", cookie: `nexora_session=${mayaCookie}` }, body: JSON.stringify({ content: "Unauthorized note", leadId: marcusLead.id }) })),
    ]);
    expect((await leadTimeline.json()).data.activities).toHaveLength(1);
    expect((await dealTimeline.json()).data.activities).toHaveLength(1);
    expect((await contactTimeline.json()).data.activities).toHaveLength(1);
    expect(hiddenContactTimeline.status).toBe(403);
    expect(hiddenLeadActivity.status).toBe(403);
  }, 20_000);
});
