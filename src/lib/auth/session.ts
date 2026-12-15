import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { UnauthorizedError } from "@/lib/api/errors";
import { SESSION_COOKIE_NAME } from "@/lib/auth/constants";
import { sessionRepository } from "@/repositories/session.repo";
import type { SafeUserRecord } from "@/repositories/user.repo";

export { SESSION_COOKIE_NAME };

const DEFAULT_TTL_HOURS = 24;

function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (secret && secret.length >= 16) {
    return secret;
  }
  if (process.env.NODE_ENV === "test") {
    return "test-only-auth-secret-32-chars-minimum";
  }
  throw new Error(
    "AUTH_SECRET environment variable must be configured with at least 16 characters."
  );
}

export function getSessionTtlHours(): number {
  const parsed = Number(process.env.SESSION_TTL_HOURS ?? DEFAULT_TTL_HOURS);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_TTL_HOURS;
  }
  return Math.min(parsed, 24 * 30);
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashSessionToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

export function signSessionCookieValue(rawToken: string): string {
  const hmac = crypto
    .createHmac("sha256", getAuthSecret())
    .update(rawToken)
    .digest("base64url");
  return `${rawToken}.${hmac}`;
}

export function verifySignedSessionCookie(cookieValue: string): string | null {
  const parts = cookieValue.split(".");
  if (parts.length !== 2) return null;
  const [rawToken, providedSig] = parts;
  if (!rawToken || !providedSig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getAuthSecret())
    .update(rawToken)
    .digest("base64url");

  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");

  if (providedBuf.length !== expectedBuf.length) {
    return null;
  }
  if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return null;
  }

  return rawToken;
}

export function setSessionCookie(
  response: NextResponse,
  rawToken: string,
  expiresAt: Date
): void {
  const signedValue = signSessionCookieValue(rawToken);
  response.cookies.set(SESSION_COOKIE_NAME, signedValue, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function resolveUserFromCookieValue(
  cookieValue: string | undefined
): Promise<SafeUserRecord | null> {
  if (!cookieValue) return null;
  const rawToken = verifySignedSessionCookie(cookieValue);
  if (!rawToken) return null;

  const tokenHash = hashSessionToken(rawToken);
  const session = await sessionRepository.findActiveSessionByTokenHash(tokenHash);
  if (!session) return null;

  if (session.expiresAt.getTime() <= Date.now()) {
    await sessionRepository.deleteByTokenHash(tokenHash);
    return null;
  }

  if (!session.user.isActive) {
    await sessionRepository.deleteByTokenHash(tokenHash);
    return null;
  }

  return session.user;
}

export async function getCurrentServerUser(): Promise<SafeUserRecord | null> {
  const cookieStore = await cookies();
  const cookieValue = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return resolveUserFromCookieValue(cookieValue);
}

export async function getRequestUser(
  request: NextRequest
): Promise<SafeUserRecord | null> {
  const cookieValue = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  return resolveUserFromCookieValue(cookieValue);
}

export async function requireRequestUser(
  request: NextRequest
): Promise<SafeUserRecord> {
  const user = await getRequestUser(request);
  if (!user) {
    throw new UnauthorizedError("Authentication required.");
  }
  return user;
}
