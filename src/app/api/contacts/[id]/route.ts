import { NextRequest } from "next/server";
import { assertSameOrigin } from "@/lib/auth/csrf";
import { requireRequestUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/response";
import { contactService } from "@/services/contact.service";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireRequestUser(request);
    const { id } = await context.params;
    const contact = await contactService.getContactById(actor, id);
    return jsonOk({ contact }, 200);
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
    const contact = await contactService.updateContact(actor, id, body);
    return jsonOk({ contact }, 200);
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
    const result = await contactService.deleteContact(actor, id);
    return jsonOk(result, 200);
  } catch (error) {
    return jsonError(error);
  }
}
