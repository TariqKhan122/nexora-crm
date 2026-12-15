import { NextRequest } from "next/server";
import { assertSameOrigin } from "@/lib/auth/csrf";
import { requireRequestUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/response";
import { companyService } from "@/services/company.service";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await requireRequestUser(request);
    const { id } = await context.params;
    const company = await companyService.getCompanyById(actor, id);
    return jsonOk({ company }, 200);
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
    const company = await companyService.updateCompany(actor, id, body);
    return jsonOk({ company }, 200);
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
    const result = await companyService.deleteCompany(actor, id);
    return jsonOk(result, 200);
  } catch (error) {
    return jsonError(error);
  }
}
