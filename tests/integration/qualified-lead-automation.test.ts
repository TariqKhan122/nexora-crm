// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma/client";
import { ForbiddenError, NotFoundError, ValidationError } from "@/lib/api/errors";
import type { AuthenticatedUser } from "@/lib/permissions/rbac";
import { calculateQualifiedFollowUpDueDate } from "@/services/workflow-automation.service";
import { leadService } from "@/services/lead.service";
import { notificationService } from "@/services/notification.service";

const envPath = path.resolve(process.cwd(), ".env");
if (!process.env.DATABASE_URL && fs.existsSync(envPath)) process.loadEnvFile(envPath);

describe("Qualified lead workflow automation PostgreSQL integration", () => {
  let owner: AuthenticatedUser;
  let otherRep: AuthenticatedUser;
  let admin: AuthenticatedUser;
  const leadIds: string[] = [];
  const userIds: string[] = [];

  beforeAll(async () => {
    const createUser = async (role: "ADMIN" | "SALES_REP", name: string) => {
      const user = await prisma.user.create({ data: { name, email: `phase08-${crypto.randomUUID()}@example.test`, passwordHash: "not-used-by-these-tests", role, isActive: true } });
      userIds.push(user.id);
      return user as AuthenticatedUser;
    };
    [owner, otherRep, admin] = await Promise.all([
      createUser("SALES_REP", "Phase 08 Owner"),
      createUser("SALES_REP", "Phase 08 Other Rep"),
      createUser("ADMIN", "Phase 08 Admin"),
    ]);
  });

  afterAll(async () => {
    if (leadIds.length) {
      await prisma.notification.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.task.deleteMany({ where: { leadId: { in: leadIds } } });
      await prisma.automationEvent.deleteMany({ where: { entityId: { in: leadIds } } });
      await prisma.lead.deleteMany({ where: { id: { in: leadIds } } });
    }
    if (userIds.length) {
      await prisma.notification.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    }
    await prisma.$disconnect();
  });

  async function createLead(assignedToId: string | null = owner.id, status: "NEW" | "CONTACTED" = "NEW") {
    const lead = await prisma.lead.create({ data: { fullName: "Phase 08 Automation Lead", email: `phase08-lead-${crypto.randomUUID()}@example.test`, status, assignedToId } });
    leadIds.push(lead.id);
    return lead;
  }

  it("creates a due-date-correct pending task, event, and notification for the actual owner", async () => {
    const lead = await createLead(owner.id, "CONTACTED");
    const startedAt = new Date();
    const result = await leadService.updateLead(owner, lead.id, { status: "QUALIFIED" });
    const finishedAt = new Date();
    const [task, events, notifications] = await Promise.all([
      prisma.task.findFirst({ where: { leadId: lead.id } }),
      prisma.automationEvent.findMany({ where: { entityType: "Lead", entityId: lead.id } }),
      prisma.notification.findMany({ where: { userId: owner.id, title: "Qualified lead follow-up scheduled" } }),
    ]);
    expect(result.lead.status).toBe("QUALIFIED");
    expect(result.automation?.followUpTask.id).toBe(task?.id);
    expect(task).toMatchObject({ status: "PENDING", assignedToId: owner.id, leadId: lead.id, title: "Follow up with Phase 08 Automation Lead" });
    const dueDateCandidates = [calculateQualifiedFollowUpDueDate(startedAt), calculateQualifiedFollowUpDueDate(finishedAt)];
    expect(dueDateCandidates.some((date) => date.getTime() === task?.dueDate.getTime())).toBe(true);
    expect(events).toHaveLength(1);
    expect(events[0].ruleName).toBe("qualified-lead-follow-up");
    expect(events[0].idempotencyKey).toContain(lead.id);
    expect(notifications).toHaveLength(1);
  });

  it("does not create another task or notification on repeated Qualified updates", async () => {
    const lead = await createLead();
    const first = await leadService.updateLead(owner, lead.id, { status: "QUALIFIED" });
    const repeated = await leadService.updateLead(owner, lead.id, { status: "QUALIFIED", notes: "Still qualified" });
    expect(first.automation?.followUpTask.id).toBeTruthy();
    expect(repeated.automation).toBeUndefined();
    expect(await prisma.task.count({ where: { leadId: lead.id } })).toBe(1);
    expect(await prisma.automationEvent.count({ where: { entityType: "Lead", entityId: lead.id } })).toBe(1);
    expect(await prisma.notification.count({ where: { userId: owner.id, linkUrl: `/tasks/${first.automation!.followUpTask.id}` } })).toBe(1);
  });

  it("allows an admin-triggered transition, assigns the task to the lead owner, and recognizes a later genuine requalification", async () => {
    const lead = await createLead(owner.id);
    const first = await leadService.updateLead(admin, lead.id, { status: "QUALIFIED" });
    expect(first.automation?.followUpTask.id).toBeTruthy();
    const firstTask = await prisma.task.findFirstOrThrow({ where: { leadId: lead.id } });
    expect(firstTask.assignedToId).toBe(owner.id);
    await leadService.updateLead(admin, lead.id, { status: "CONTACTED" });
    const requalified = await leadService.updateLead(admin, lead.id, { status: "QUALIFIED" });
    expect(requalified.automation?.followUpTask.id).not.toBe(firstTask.id);
    expect(await prisma.task.count({ where: { leadId: lead.id } })).toBe(2);
    expect(await prisma.automationEvent.count({ where: { entityType: "Lead", entityId: lead.id, ruleName: "qualified-lead-follow-up" } })).toBe(2);
  });

  it("serializes concurrent qualifying requests and creates only one automation event", async () => {
    const lead = await createLead();
    const results = await Promise.all([
      leadService.updateLead(owner, lead.id, { status: "QUALIFIED" }),
      leadService.updateLead(owner, lead.id, { status: "QUALIFIED" }),
    ]);
    const generatedTaskId = results.find((result) => result.automation)?.automation?.followUpTask.id;
    expect(results.filter((result) => result.automation).length).toBe(1);
    expect(await prisma.task.count({ where: { leadId: lead.id } })).toBe(1);
    expect(await prisma.automationEvent.count({ where: { entityType: "Lead", entityId: lead.id } })).toBe(1);
    expect(await prisma.notification.count({ where: { userId: owner.id, linkUrl: `/tasks/${generatedTaskId}` } })).toBe(1);
  });

  it("blocks unauthorized ownership updates and rolls back qualification when automation cannot assign an owner", async () => {
    const foreignLead = await createLead(owner.id);
    await expect(leadService.updateLead(otherRep, foreignLead.id, { status: "QUALIFIED" })).rejects.toBeInstanceOf(ForbiddenError);

    const unassignedLead = await createLead(null);
    await expect(leadService.updateLead(admin, unassignedLead.id, { status: "QUALIFIED" })).rejects.toBeInstanceOf(ValidationError);
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: unassignedLead.id } })).status).toBe("NEW");
    expect(await prisma.task.count({ where: { leadId: unassignedLead.id } })).toBe(0);
    expect(await prisma.automationEvent.count({ where: { entityType: "Lead", entityId: unassignedLead.id } })).toBe(0);
  });

  it("rolls back the lead update and leaves no task when the event idempotency insert fails", async () => {
    const lead = await createLead();
    const notificationsBefore = await prisma.notification.count({ where: { userId: owner.id } });
    await prisma.automationEvent.create({
      data: {
        ruleName: "test-idempotency-collision",
        entityType: "Test",
        entityId: lead.id,
        idempotencyKey: `qualified-lead-follow-up:${lead.id}:1`,
      },
    });
    await expect(leadService.updateLead(owner, lead.id, { status: "QUALIFIED" })).rejects.toBeTruthy();
    expect((await prisma.lead.findUniqueOrThrow({ where: { id: lead.id } })).status).toBe("NEW");
    expect(await prisma.task.count({ where: { leadId: lead.id } })).toBe(0);
    expect(await prisma.notification.count({ where: { userId: owner.id } })).toBe(notificationsBefore);
  });

  it("returns only the current user’s notifications and cannot mark another user’s notification read", async () => {
    const [mine, theirs] = await Promise.all([
      prisma.notification.create({ data: { userId: owner.id, type: "TASK_CREATED", title: "Mine", message: "Private to owner" } }),
      prisma.notification.create({ data: { userId: otherRep.id, type: "TASK_CREATED", title: "Theirs", message: "Private to other rep" } }),
    ]);
    const listed = await notificationService.listNotifications(owner);
    expect(listed.notifications.map((notification) => notification.id)).toContain(mine.id);
    expect(listed.notifications.map((notification) => notification.id)).not.toContain(theirs.id);
    await expect(notificationService.setNotificationRead(owner, theirs.id, { isRead: true })).rejects.toBeInstanceOf(NotFoundError);
    expect((await prisma.notification.findUniqueOrThrow({ where: { id: theirs.id } })).isRead).toBe(false);
  });
});
