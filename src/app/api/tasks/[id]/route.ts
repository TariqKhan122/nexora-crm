import { NextRequest } from "next/server";
import { assertSameOrigin } from "@/lib/auth/csrf";
import { requireRequestUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/response";
import { taskService } from "@/services/task.service";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const actor = await requireRequestUser(request);
    const { id } = await context.params;
    return jsonOk({ task: await taskService.getTaskById(actor, id) });
  } catch (error) { return jsonError(error); }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    assertSameOrigin(request);
    const actor = await requireRequestUser(request);
    const { id } = await context.params;
    return jsonOk({ task: await taskService.updateTask(actor, id, await request.json()) });
  } catch (error) { return jsonError(error); }
}
