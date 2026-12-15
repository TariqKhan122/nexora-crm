import { prisma } from "@/lib/prisma/client";
import { SAFE_USER_SELECT } from "@/repositories/user.repo";

export const sessionRepository = {
  async createSession(data: {
    tokenHash: string;
    userId: string;
    expiresAt: Date;
    userAgent?: string | null;
    ipAddress?: string | null;
  }) {
    return prisma.session.create({
      data: {
        tokenHash: data.tokenHash,
        userId: data.userId,
        expiresAt: data.expiresAt,
        userAgent: data.userAgent ?? null,
        ipAddress: data.ipAddress ?? null,
      },
      select: {
        id: true,
        expiresAt: true,
      },
    });
  },

  async findActiveSessionByTokenHash(tokenHash: string) {
    return prisma.session.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: SAFE_USER_SELECT,
        },
      },
    });
  },

  async deleteByTokenHash(tokenHash: string): Promise<void> {
    await prisma.session.deleteMany({
      where: { tokenHash },
    });
  },

  async deleteExpiredSessions(now = new Date()): Promise<number> {
    const res = await prisma.session.deleteMany({
      where: {
        expiresAt: { lt: now },
      },
    });
    return res.count;
  },
};
