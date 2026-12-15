import { NextRequest } from "next/server";
import { assertSameOrigin } from "@/lib/auth/csrf";
import {
  clearSessionCookie,
  SESSION_COOKIE_NAME,
} from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/response";
import { authService } from "@/services/auth.service";

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const cookieValue = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    await authService.logout(cookieValue);
    const response = jsonOk({ loggedOut: true }, 200);
    clearSessionCookie(response);
    return response;
  } catch (error) {
    return jsonError(error);
  }
}
