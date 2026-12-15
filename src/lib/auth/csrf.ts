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

  const source = request.headers.get("origin") ?? request.headers.get("referer");
  if (!source) {
    // Native/server-to-server clients may omit browser provenance headers.
    return;
  }

  try {
    const sourceUrl = new URL(source);
    const canonicalOrigin = process.env.APP_URL
      ? new URL(process.env.APP_URL).origin
      : request.nextUrl.origin;

    if (sourceUrl.origin !== canonicalOrigin) {
      throw new ForbiddenError("Cross-origin request blocked.");
    }
  } catch (err) {
    if (err instanceof ForbiddenError) throw err;
    throw new ForbiddenError("Invalid request origin.");
  }
}
