import { NextRequest } from "next/server";
import { assertSameOrigin } from "@/lib/auth/csrf";
import { requireRequestUser } from "@/lib/auth/session";
import { extractQueryParams } from "@/lib/api/query";
import { jsonError, jsonOk } from "@/lib/api/response";
import { companyService } from "@/services/company.service";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireRequestUser(request);
    const result = await companyService.listCompanies(
      actor,
      extractQueryParams(request)
    );
    return jsonOk({ companies: result.items }, 200, {
      pagination: result.pagination,
    });
  } catch (error) {
    return jsonError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const actor = await requireRequestUser(request);
    const body = await request.json();
    const company = await companyService.createCompany(actor, body);
    return jsonOk({ company }, 201);
  } catch (error) {
    return jsonError(error);
  }
}
