import { NextRequest } from "next/server";
import { assertSameOrigin } from "@/lib/auth/csrf";
import { requireRequestUser } from "@/lib/auth/session";
import { extractQueryParams } from "@/lib/api/query";
import { jsonError, jsonOk } from "@/lib/api/response";
import { activityService } from "@/services/activity.service";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireRequestUser(request);
    const result = await activityService.listActivities(actor, extractQueryParams(request));
    return jsonOk({ activities: result.items }, 200, { pagination: result.pagination });
  } catch (error) { return jsonError(error); }
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const actor = await requireRequestUser(request);
    return jsonOk({ activity: await activityService.createActivity(actor, await request.json()) }, 201);
  } catch (error) { return jsonError(error); }
}
