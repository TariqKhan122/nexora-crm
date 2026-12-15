import { NextRequest } from "next/server";
import { requireRequestUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/response";
import { notificationService } from "@/services/notification.service";

export async function GET(request: NextRequest) {
  try {
    const actor = await requireRequestUser(request);
    return jsonOk(await notificationService.listNotifications(actor));
  } catch (error) {
    return jsonError(error);
  }
}
