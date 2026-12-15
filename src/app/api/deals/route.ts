import { NextRequest } from "next/server";
import { assertSameOrigin } from "@/lib/auth/csrf";
import { requireRequestUser } from "@/lib/auth/session";
import { extractQueryParams } from "@/lib/api/query";
import { jsonError, jsonOk } from "@/lib/api/response";
import { dealService } from "@/services/deal.service";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireRequestUser(request);
    const result = await dealService.listDeals(actor, extractQueryParams(request));
    return jsonOk({ deals: result.items }, 200, { pagination: result.pagination });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const actor = await requireRequestUser(request);
    const deal = await dealService.createDeal(actor, await request.json());
    return jsonOk({ deal }, 201);
  } catch (error) {
    return jsonError(error);
  }
}
