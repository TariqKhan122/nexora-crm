import { NextRequest } from "next/server";
import { assertSameOrigin } from "@/lib/auth/csrf";
import { requireRequestUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/response";
import { leadService } from "@/services/lead.service";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireRequestUser(request);
    const { id } = await context.params;
    const lead = await leadService.getLeadById(actor, id);
    return jsonOk({ lead }, 200);
  } catch (error) {
    return jsonError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(request);
    const actor = await requireRequestUser(request);
    const { id } = await context.params;
    const body = await request.json();
    const result = await leadService.updateLead(actor, id, body);
    return jsonOk({ lead: result.lead, ...(result.automation ? { automation: result.automation } : {}) }, 200);
  } catch (error) {
    return jsonError(error);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    assertSameOrigin(request);
    const actor = await requireRequestUser(request);
    const { id } = await context.params;
    const result = await leadService.deleteLead(actor, id);
    return jsonOk(result, 200);
  } catch (error) {
    return jsonError(error);
  }
}
