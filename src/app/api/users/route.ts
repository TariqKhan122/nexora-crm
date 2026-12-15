import { NextRequest } from "next/server";
import { assertSameOrigin } from "@/lib/auth/csrf";
import { requireRequestUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/response";
import { userService } from "@/services/user.service";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireRequestUser(request);
    const users = await userService.listUsers(actor);
    return jsonOk({ users }, 200);
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const actor = await requireRequestUser(request);
    const body = await request.json();
    const user = await userService.createUser(actor, body);
    return jsonOk({ user }, 201);
  } catch (error) {
    return jsonError(error);
  }
}
