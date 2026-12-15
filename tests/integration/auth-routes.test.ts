import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { hashPassword } from "@/lib/auth/password";
import { signSessionCookieValue } from "@/lib/auth/session";
import { resetRateLimiter } from "@/lib/auth/rate-limit";

const { mockUserRepo, mockSessionRepo } = vi.hoisted(() => ({
  mockUserRepo: {
    findByEmailForAuth: vi.fn(),
    findSafeById: vi.fn(),
    listAll: vi.fn(),
    createUser: vi.fn(),
    updateUser: vi.fn(),
    setActiveStatus: vi.fn(),
  },
  mockSessionRepo: {
    createSession: vi.fn(),
    findActiveSessionByTokenHash: vi.fn(),
    deleteByTokenHash: vi.fn(),
    deleteExpiredSessions: vi.fn(),
  },
}));

vi.mock("@/repositories/user.repo", () => ({
  SAFE_USER_SELECT: {},
  userRepository: mockUserRepo,
}));

vi.mock("@/repositories/session.repo", () => ({
  sessionRepository: mockSessionRepo,
}));

import { POST as loginPost } from "@/app/api/auth/login/route";
import { POST as logoutPost } from "@/app/api/auth/logout/route";
import { GET as meGet } from "@/app/api/auth/me/route";
import { GET as usersGet, POST as usersPost } from "@/app/api/users/route";
import { PATCH as userStatusPatch } from "@/app/api/users/[id]/status/route";

describe("Auth & User Management API routes", () => {
  const now = new Date();
  let adminHash = "";

  beforeEach(async () => {
    vi.clearAllMocks();
    resetRateLimiter();
    adminHash = await hashPassword("AdminDemo!2026");
  });

  it("logs in an active user, sets HTTP-only cookie, and omits passwordHash", async () => {
    mockUserRepo.findByEmailForAuth.mockResolvedValue({
      id: "admin_1",
      name: "Alex Mercer",
      email: "admin@nexoracrm.dev",
      passwordHash: adminHash,
      role: "ADMIN",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
    mockSessionRepo.createSession.mockResolvedValue({
      id: "sess_1",
      expiresAt: new Date(Date.now() + 86_400_000),
    });

    const req = new NextRequest("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "admin@nexoracrm.dev",
        password: "AdminDemo!2026",
      }),
    });

    const res = await loginPost(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data.user.email).toBe("admin@nexoracrm.dev");
    expect(json.data.user.passwordHash).toBeUndefined();

    const setCookie = res.headers.get("set-cookie");
    expect(setCookie).toContain("nexora_session=");
    expect(setCookie?.toLowerCase()).toContain("httponly");
    expect(mockSessionRepo.createSession).toHaveBeenCalledTimes(1);
  });

  it("rejects deactivated users on login with 403", async () => {
    mockUserRepo.findByEmailForAuth.mockResolvedValue({
      id: "rep_disabled",
      name: "Disabled Rep",
      email: "disabled@nexoracrm.dev",
      passwordHash: adminHash,
      role: "SALES_REP",
      isActive: false,
      createdAt: now,
      updatedAt: now,
    });

    const req = new NextRequest("http://localhost:3000/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "disabled@nexoracrm.dev",
        password: "AdminDemo!2026",
      }),
    });

    const res = await loginPost(req);
    expect(res.status).toBe(403);
    expect(mockSessionRepo.createSession).not.toHaveBeenCalled();
  });

  it("returns 401 for unauthenticated /api/auth/me and clears session on logout", async () => {
    const unauthReq = new NextRequest("http://localhost:3000/api/auth/me");
    const unauthRes = await meGet(unauthReq);
    expect(unauthRes.status).toBe(401);

    const cookieVal = signSessionCookieValue("raw_token_12345678901234567890");
    const logoutReq = new NextRequest("http://localhost:3000/api/auth/logout", {
      method: "POST",
      headers: { cookie: `nexora_session=${cookieVal}` },
    });
    const logoutRes = await logoutPost(logoutReq);
    expect(logoutRes.status).toBe(200);
    expect(mockSessionRepo.deleteByTokenHash).toHaveBeenCalledTimes(1);
  });

  it("blocks Sales Representatives from Admin user management endpoints with 403", async () => {
    const repCookie = signSessionCookieValue("rep_token_1234567890123456789012");
    mockSessionRepo.findActiveSessionByTokenHash.mockResolvedValue({
      id: "sess_rep",
      expiresAt: new Date(Date.now() + 3_600_000),
      user: {
        id: "rep_1",
        name: "Maya Lin",
        email: "maya.lin@nexoracrm.dev",
        role: "SALES_REP",
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    });

    const listReq = new NextRequest("http://localhost:3000/api/users", {
      headers: { cookie: `nexora_session=${repCookie}` },
    });
    const listRes = await usersGet(listReq);
    expect(listRes.status).toBe(403);

    const createReq = new NextRequest("http://localhost:3000/api/users", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        cookie: `nexora_session=${repCookie}`,
      },
      body: JSON.stringify({
        name: "Unauthorized Create",
        email: "new@nexoracrm.dev",
        password: "Password123",
        role: "SALES_REP",
      }),
    });
    const createRes = await usersPost(createReq);
    expect(createRes.status).toBe(403);
  });

  it("allows Admin to create sales reps and deactivate users", async () => {
    const adminCookie = signSessionCookieValue("adm_token_1234567890123456789012");
    mockSessionRepo.findActiveSessionByTokenHash.mockResolvedValue({
      id: "sess_admin",
      expiresAt: new Date(Date.now() + 3_600_000),
      user: {
        id: "admin_1",
        name: "Alex Mercer",
        email: "admin@nexoracrm.dev",
        role: "ADMIN",
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    });

    mockUserRepo.findByEmailForAuth.mockResolvedValue(null);
    mockUserRepo.createUser.mockResolvedValue({
      id: "rep_new",
      name: "Jordan Blake",
      email: "jordan.blake@nexoracrm.dev",
      role: "SALES_REP",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });

    const createReq = new NextRequest("http://localhost:3000/api/users", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        cookie: `nexora_session=${adminCookie}`,
      },
      body: JSON.stringify({
        name: "Jordan Blake",
        email: "jordan.blake@nexoracrm.dev",
        password: "SalesUser123",
        role: "SALES_REP",
      }),
    });
    const createRes = await usersPost(createReq);
    expect(createRes.status).toBe(201);

    mockUserRepo.findSafeById.mockResolvedValue({
      id: "rep_new",
      name: "Jordan Blake",
      email: "jordan.blake@nexoracrm.dev",
      role: "SALES_REP",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
    mockUserRepo.setActiveStatus.mockResolvedValue({
      id: "rep_new",
      name: "Jordan Blake",
      email: "jordan.blake@nexoracrm.dev",
      role: "SALES_REP",
      isActive: false,
      createdAt: now,
      updatedAt: now,
    });

    const statusReq = new NextRequest(
      "http://localhost:3000/api/users/rep_new/status",
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          cookie: `nexora_session=${adminCookie}`,
        },
        body: JSON.stringify({ isActive: false }),
      }
    );
    const statusRes = await userStatusPatch(statusReq, {
      params: Promise.resolve({ id: "rep_new" }),
    });
    expect(statusRes.status).toBe(200);
    const body = await statusRes.json();
    expect(body.data.user.isActive).toBe(false);
    expect(mockUserRepo.setActiveStatus).toHaveBeenCalledWith("rep_new", false);
  });
});
