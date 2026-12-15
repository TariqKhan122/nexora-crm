import { NextRequest } from "next/server";
import { requireRequestUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/response";

export async function GET(request: NextRequest) {
  try {
    const user = await requireRequestUser(request);
    return jsonOk({ user }, 200);
  } catch (error) {
    return jsonError(error);
  }
}
