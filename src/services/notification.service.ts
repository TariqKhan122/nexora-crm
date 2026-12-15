import { NotFoundError } from "@/lib/api/errors";
import { assertActiveUser, type AuthenticatedUser } from "@/lib/permissions/rbac";
import { idParamSchema } from "@/lib/validations/crm";
import { notificationReadSchema } from "@/lib/validations/notification";
import { notificationRepository } from "@/repositories/notification.repo";

export const notificationService = {
  async listNotifications(actor: AuthenticatedUser) {
    assertActiveUser(actor);
    return notificationRepository.listForUser(actor.id);
  },

  async setNotificationRead(actor: AuthenticatedUser, rawId: string, payload: unknown) {
    assertActiveUser(actor);
    const id = idParamSchema.parse(rawId);
    const { isRead } = notificationReadSchema.parse(payload);
    const notification = await notificationRepository.setReadForUser(id, actor.id, isRead);
    if (!notification) throw new NotFoundError("Notification not found.");
    return notification;
  },
};
