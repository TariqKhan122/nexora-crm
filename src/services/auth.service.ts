import {
  ForbiddenError,
  RateLimitError,
  UnauthorizedError,
} from "@/lib/api/errors";
import { verifyPassword } from "@/lib/auth/password";
import { checkRateLimit } from "@/lib/auth/rate-limit";
import {
  generateSessionToken,
  getSessionTtlHours,
  hashSessionToken,
  verifySignedSessionCookie,
} from "@/lib/auth/session";
import { sessionRepository } from "@/repositories/session.repo";
import { userRepository, type SafeUserRecord } from "@/repositories/user.repo";
import { loginSchema } from "@/lib/validations/auth";

export interface LoginMeta {
  ipAddress?: string | null;
  userAgent?: string | null;
}

export interface LoginResult {
  user: SafeUserRecord;
  rawToken: string;
  expiresAt: Date;
}

export const authService = {
  async login(payload: unknown, meta: LoginMeta = {}): Promise<LoginResult> {
    const parsed = loginSchema.parse(payload);
    const rateKey = `login:${meta.ipAddress ?? "unknown"}:${parsed.email}`;
    const rate = checkRateLimit(rateKey, 10, 15 * 60 * 1000);
    if (!rate.allowed) {
      throw new RateLimitError(
        "Too many login attempts. Please wait before trying again.",
        rate.retryAfterSeconds
      );
    }

    const userRecord = await userRepository.findByEmailForAuth(parsed.email);
    if (!userRecord) {
      throw new UnauthorizedError("Invalid email or password.");
    }

    const passwordValid = await verifyPassword(
      parsed.password,
      userRecord.passwordHash
    );
    if (!passwordValid) {
      throw new UnauthorizedError("Invalid email or password.");
    }

    if (!userRecord.isActive) {
      throw new ForbiddenError(
        "Your account has been deactivated. Contact an administrator."
      );
    }

    const rawToken = generateSessionToken();
    const tokenHash = hashSessionToken(rawToken);
    const expiresAt = new Date(
      Date.now() + getSessionTtlHours() * 60 * 60 * 1000
    );

    await sessionRepository.createSession({
      tokenHash,
      userId: userRecord.id,
      expiresAt,
      ipAddress: meta.ipAddress ?? null,
      userAgent: meta.userAgent ?? null,
    });

    const safeUser: SafeUserRecord = {
      id: userRecord.id,
      name: userRecord.name,
      email: userRecord.email,
      role: userRecord.role,
      isActive: userRecord.isActive,
      createdAt: userRecord.createdAt,
      updatedAt: userRecord.updatedAt,
    };

    return { user: safeUser, rawToken, expiresAt };
  },

  async logout(cookieValue: string | undefined): Promise<void> {
    if (!cookieValue) return;
    const rawToken = verifySignedSessionCookie(cookieValue);
    if (!rawToken) return;
    const tokenHash = hashSessionToken(rawToken);
    await sessionRepository.deleteByTokenHash(tokenHash);
  },
};
