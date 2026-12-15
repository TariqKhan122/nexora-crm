import { NextRequest } from "next/server";
import { ForbiddenError } from "@/lib/api/errors";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Verifies same-origin Origin/Referer header on state-changing requests
 * to complement SameSite=Lax HTTP-only session cookies against CSRF.
 */
export function assertSameOrigin(request: NextRequest): void {
  if (SAFE_METHODS.has(request.method.toUpperCase())) {
    return;
  }

  const origin = request.headers.get("origin");
  if (!origin) {
    // Non-browser API clients (curl, server integration tests) may omit Origin.
    // Browser cross-origin mutating requests always include Origin.
    return;
  }

  const host = request.headers.get("host");
  const appUrl = process.env.APP_URL;

  try {
    const originUrl = new URL(origin);
    const allowedHosts = new Set<string>();
    if (host) allowedHosts.add(host.toLowerCase());
    if (appUrl) {
      allowedHosts.add(new URL(appUrl).host.toLowerCase());
    }

    if (!allowedHosts.has(originUrl.host.toLowerCase())) {
      throw new ForbiddenError("Cross-origin request blocked.");
    }
  } catch (err) {
    if (err instanceof ForbiddenError) throw err;
    throw new ForbiddenError("Invalid request origin.");
  }
}
