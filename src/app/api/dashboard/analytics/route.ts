import { NextRequest } from "next/server";
import { requireRequestUser } from "@/lib/auth/session";
import { extractQueryParams } from "@/lib/api/query";
import { jsonError, jsonOk } from "@/lib/api/response";
import { dashboardService } from "@/services/dashboard.service";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireRequestUser(request);
    return jsonOk(await dashboardService.getAnalytics(actor, extractQueryParams(request)));
  } catch (error) {
    return jsonError(error);
  }
}
