import { NextRequest } from "next/server";
import { assertSameOrigin } from "@/lib/auth/csrf";
import { requireRequestUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/response";
import { dealService } from "@/services/deal.service";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(request);
    const actor = await requireRequestUser(request);
    const { id } = await context.params;
    const deal = await dealService.transitionDealStage(actor, id, await request.json());
    return jsonOk({ deal });
  } catch (error) {
    return jsonError(error);
  }
}
