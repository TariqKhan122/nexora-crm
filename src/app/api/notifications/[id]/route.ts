import { NextRequest } from "next/server";
import { assertSameOrigin } from "@/lib/auth/csrf";
import { requireRequestUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/api/response";
import { notificationService } from "@/services/notification.service";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    assertSameOrigin(request);
    const actor = await requireRequestUser(request);
    const { id } = await params;
    return jsonOk({ notification: await notificationService.setNotificationRead(actor, id, await request.json()) });
  } catch (error) {
    return jsonError(error);
  }
}
