import { NextRequest } from "next/server";
import { assertSameOrigin } from "@/lib/auth/csrf";
import { setSessionCookie } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/response";
import { authService } from "@/services/auth.service";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const body = await request.json();

    const ipAddress =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      request.headers.get("x-real-ip") ??
      null;
    const userAgent = request.headers.get("user-agent") ?? null;

    const result = await authService.login(body, { ipAddress, userAgent });
    const response = jsonOk({ user: result.user }, 200);
    setSessionCookie(response, result.rawToken, result.expiresAt);
    return response;
  } catch (error) {
    return jsonError(error);
  }
}
