import { prisma } from "@/lib/prisma/client";

const notificationSelect = {
  id: true,
  type: true,
  title: true,
  message: true,
  linkUrl: true,
  isRead: true,
  createdAt: true,
} as const;

export const notificationRepository = {
  async listForUser(userId: string, take = 20) {
    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({ where: { userId }, select: notificationSelect, orderBy: { createdAt: "desc" }, take }),
      prisma.notification.count({ where: { userId, isRead: false } }),
    ]);
    return { notifications, unreadCount };
  },

  async setReadForUser(id: string, userId: string, isRead: boolean) {
    const updated = await prisma.notification.updateMany({ where: { id, userId }, data: { isRead } });
    if (updated.count === 0) return null;
    return prisma.notification.findFirst({ where: { id, userId }, select: notificationSelect });
  },
};
