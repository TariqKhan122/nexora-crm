import { beforeEach, describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import {
  generateSessionToken,
  hashSessionToken,
  signSessionCookieValue,
  verifySignedSessionCookie,
} from "@/lib/auth/session";
import { checkRateLimit, resetRateLimiter } from "@/lib/auth/rate-limit";
import {
  assertActiveUser,
  assertAdmin,
  assertRecordAccess,
  canAccessOwnedRecord,
  scopeWhereByRole,
  type AuthenticatedUser,
} from "@/lib/permissions/rbac";
import { ForbiddenError } from "@/lib/api/errors";

const adminUser: AuthenticatedUser = {
  id: "user_admin_1",
  name: "Alex Mercer",
  email: "admin@nexoracrm.dev",
  role: "ADMIN",
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const repOne: AuthenticatedUser = {
  id: "user_rep_1",
  name: "Maya Lin",
  email: "maya@nexoracrm.dev",
  role: "SALES_REP",
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const inactiveRep: AuthenticatedUser = {
  ...repOne,
  id: "user_rep_inactive",
  isActive: false,
};

describe("password hashing", () => {
  it("hashes password with bcrypt and verifies matching/non-matching secrets", async () => {
    const hash = await hashPassword("SecurePass123!");
    expect(hash).toMatch(/^\$2[aby]\$/);
    expect(hash).not.toBe("SecurePass123!");

    await expect(verifyPassword("SecurePass123!", hash)).resolves.toBe(true);
    await expect(verifyPassword("WrongPass123!", hash)).resolves.toBe(false);
    await expect(verifyPassword("", hash)).resolves.toBe(false);
  });
});

describe("session tokens and signed cookies", () => {
  it("generates high-entropy tokens and SHA-256 hashes", () => {
    const t1 = generateSessionToken();
    const t2 = generateSessionToken();
    expect(t1).not.toBe(t2);
    expect(t1.length).toBeGreaterThanOrEqual(32);

    const h1 = hashSessionToken(t1);
    expect(h1).toHaveLength(64);
    expect(h1).not.toBe(t1);
  });

  it("signs cookies with HMAC and rejects tampered or malformed values", () => {
    const raw = generateSessionToken();
    const signed = signSessionCookieValue(raw);

    expect(verifySignedSessionCookie(signed)).toBe(raw);
    expect(verifySignedSessionCookie(`${raw}.tamperedSig`)).toBeNull();
    expect(verifySignedSessionCookie("malformed-no-dot")).toBeNull();
    expect(verifySignedSessionCookie("")).toBeNull();
  });
});

describe("login rate limiter", () => {
  beforeEach(() => {
    resetRateLimiter();
  });

  it("enforces limit and returns retryAfterSeconds when exceeded", () => {
    for (let i = 0; i < 3; i += 1) {
      expect(checkRateLimit("ip:user@test.dev", 3, 60_000).allowed).toBe(true);
    }
    const blocked = checkRateLimit("ip:user@test.dev", 3, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });
});

describe("RBAC and record ownership enforcement", () => {
  it("allows admins across all records and blocks sales reps from admin actions", () => {
    expect(() => assertAdmin(adminUser)).not.toThrow();
    expect(() => assertAdmin(repOne)).toThrow(ForbiddenError);
    expect(() => assertActiveUser(inactiveRep)).toThrow(ForbiddenError);
  });

  it("enforces strict ownership for sales reps and blocks cross-rep access", () => {
    expect(canAccessOwnedRecord(adminUser, "user_rep_2")).toBe(true);
    expect(canAccessOwnedRecord(adminUser, null)).toBe(true);

    expect(canAccessOwnedRecord(repOne, "user_rep_1")).toBe(true);
    expect(canAccessOwnedRecord(repOne, "user_rep_2")).toBe(false);
    expect(canAccessOwnedRecord(repOne, null)).toBe(false);
    expect(canAccessOwnedRecord(inactiveRep, "user_rep_inactive")).toBe(false);

    expect(() => assertRecordAccess(repOne, "user_rep_2", "lead")).toThrow(
      ForbiddenError
    );
  });

  it("builds role-scoped Prisma where clauses", () => {
    expect(scopeWhereByRole(adminUser)).toEqual({});
    expect(scopeWhereByRole(repOne)).toEqual({ assignedToId: "user_rep_1" });
    expect(scopeWhereByRole(repOne, "ownerId")).toEqual({
      ownerId: "user_rep_1",
    });
  });
});
