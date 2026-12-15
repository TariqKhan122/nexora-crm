// @vitest-environment node
import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma/client";
import { authService } from "@/services/auth.service";
import { userService } from "@/services/user.service";
import {
  resolveUserFromCookieValue,
  signSessionCookieValue,
} from "@/lib/auth/session";
import {
  assertRecordAccess,
  scopeWhereByRole,
  type AuthenticatedUser,
} from "@/lib/permissions/rbac";
import { resetRateLimiter } from "@/lib/auth/rate-limit";
import { ForbiddenError, UnauthorizedError } from "@/lib/api/errors";

// Load local .env safely into process.env without logging any values
const envPath = path.resolve(process.cwd(), ".env");
if (!process.env.DATABASE_URL && fs.existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

describe("Live PostgreSQL Auth, Session & RBAC Integration", () => {
  const testRepEmail = `live.test.rep.${Date.now()}@nexoracrm.dev`;
  const testRepPassword = "LiveTestRep!2026";
  let adminUser: AuthenticatedUser;
  let createdRepId: string | null = null;

  beforeAll(async () => {
    resetRateLimiter();
    const adminEmail =
      process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase() ||
      "admin@nexoracrm.dev";
    const adminPassword = process.env.SEED_ADMIN_PASSWORD || "AdminDemo!2026";

    const loginResult = await authService.login({
      email: adminEmail,
      password: adminPassword,
    });
    adminUser = loginResult.user;

    // Clean up login test session created in beforeAll after extracting user
    await authService.logout(signSessionCookieValue(loginResult.rawToken));
  });

  afterAll(async () => {
    if (createdRepId) {
      await prisma.session.deleteMany({ where: { userId: createdRepId } });
      await prisma.user.deleteMany({ where: { id: createdRepId } });
    }
    await prisma.$disconnect();
  });

  it("verifies seeded PostgreSQL record counts across core CRM entities", async () => {
    const [
      users,
      companies,
      contacts,
      leads,
      deals,
      stageHistory,
      tasks,
      activities,
      notifications,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.company.count(),
      prisma.contact.count(),
      prisma.lead.count(),
      prisma.deal.count(),
      prisma.dealStageHistory.count(),
      prisma.task.count(),
      prisma.activity.count(),
      prisma.notification.count(),
    ]);

    expect(users).toBeGreaterThanOrEqual(4);
    expect(companies).toBeGreaterThanOrEqual(6);
    expect(contacts).toBeGreaterThanOrEqual(6);
    expect(leads).toBeGreaterThanOrEqual(20);
    expect(deals).toBeGreaterThanOrEqual(8);
    expect(stageHistory).toBeGreaterThanOrEqual(8);
    expect(tasks).toBeGreaterThanOrEqual(5);
    expect(activities).toBeGreaterThanOrEqual(3);
    expect(notifications).toBeGreaterThanOrEqual(3);
  });

  it("authenticates against PostgreSQL, persists hashed session, and revokes on logout", async () => {
    const adminEmail =
      process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase() ||
      "admin@nexoracrm.dev";
    const adminPassword = process.env.SEED_ADMIN_PASSWORD || "AdminDemo!2026";

    const login = await authService.login({
      email: adminEmail,
      password: adminPassword,
    });
    expect(login.user.role).toBe("ADMIN");
    expect((login.user as unknown as Record<string, unknown>).passwordHash).toBeUndefined();

    const cookieVal = signSessionCookieValue(login.rawToken);
    const resolved = await resolveUserFromCookieValue(cookieVal);
    expect(resolved?.id).toBe(login.user.id);
    expect(resolved?.email).toBe(adminEmail);

    await authService.logout(cookieVal);
    const afterLogout = await resolveUserFromCookieValue(cookieVal);
    expect(afterLogout).toBeNull();
  });

  it("rejects invalid passwords and enforces Sales Rep RBAC and ownership isolation", async () => {
    await expect(
      authService.login({
        email: adminUser.email,
        password: "WrongPassword!999",
      })
    ).rejects.toThrow(UnauthorizedError);

    // Admin provisions a new Sales Representative in PostgreSQL
    const createdRep = await userService.createUser(adminUser, {
      name: "Temp Integration Rep",
      email: testRepEmail,
      password: testRepPassword,
      role: "SALES_REP",
    });
    createdRepId = createdRep.id;
    expect(createdRep.role).toBe("SALES_REP");
    expect(createdRep.isActive).toBe(true);

    // Sales Rep logs in
    const repLogin = await authService.login({
      email: testRepEmail,
      password: testRepPassword,
    });
    const repCookie = signSessionCookieValue(repLogin.rawToken);

    // Sales Rep is blocked from Admin user management
    await expect(userService.listUsers(repLogin.user)).rejects.toThrow(
      ForbiddenError
    );
    await expect(
      userService.setUserStatus(repLogin.user, adminUser.id, { isActive: false })
    ).rejects.toThrow(ForbiddenError);

    // Sales Rep ownership scoping on real PostgreSQL leads
    const adminVisibleLeads = await prisma.lead.findMany({
      where: scopeWhereByRole(adminUser),
      select: { id: true, assignedToId: true },
    });
    const repVisibleLeads = await prisma.lead.findMany({
      where: scopeWhereByRole(repLogin.user),
      select: { id: true, assignedToId: true },
    });

    expect(adminVisibleLeads.length).toBeGreaterThanOrEqual(20);
    expect(repVisibleLeads.length).toBe(0);

    const otherRepLead = adminVisibleLeads.find(
      (lead) => lead.assignedToId && lead.assignedToId !== repLogin.user.id
    );
    expect(otherRepLead).toBeDefined();
    expect(() =>
      assertRecordAccess(repLogin.user, otherRepLead?.assignedToId, "lead")
    ).toThrow(ForbiddenError);

    // Admin deactivates Sales Rep -> active DB session is revoked atomically
    const deactivated = await userService.setUserStatus(
      adminUser,
      createdRep.id,
      { isActive: false }
    );
    expect(deactivated.isActive).toBe(false);

    const sessionCountAfterDeactivate = await prisma.session.count({
      where: { userId: createdRep.id },
    });
    expect(sessionCountAfterDeactivate).toBe(0);

    const resolvedAfterDeactivate = await resolveUserFromCookieValue(repCookie);
    expect(resolvedAfterDeactivate).toBeNull();

    await expect(
      authService.login({
        email: testRepEmail,
        password: testRepPassword,
      })
    ).rejects.toThrow(ForbiddenError);
  });
});
