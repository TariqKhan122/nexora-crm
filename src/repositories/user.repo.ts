import { Prisma, type UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma/client";

export const SAFE_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

export type SafeUserRecord = Prisma.UserGetPayload<{
  select: typeof SAFE_USER_SELECT;
}>;

export const userRepository = {
  async findByEmailForAuth(email: string) {
    return prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
      select: {
        ...SAFE_USER_SELECT,
        passwordHash: true,
      },
    });
  },

  async findSafeById(id: string): Promise<SafeUserRecord | null> {
    return prisma.user.findUnique({
      where: { id },
      select: SAFE_USER_SELECT,
    });
  },

  async listAll(): Promise<SafeUserRecord[]> {
    return prisma.user.findMany({
      select: SAFE_USER_SELECT,
      orderBy: [{ role: "asc" }, { createdAt: "desc" }],
    });
  },

  async createUser(data: {
    name: string;
    email: string;
    passwordHash: string;
    role: UserRole;
  }): Promise<SafeUserRecord> {
    return prisma.user.create({
      data: {
        name: data.name,
        email: data.email.trim().toLowerCase(),
        passwordHash: data.passwordHash,
        role: data.role,
        isActive: true,
      },
      select: SAFE_USER_SELECT,
    });
  },

  async updateUser(
    id: string,
    data: { name?: string; role?: UserRole }
  ): Promise<SafeUserRecord> {
    return prisma.user.update({
      where: { id },
      data,
      select: SAFE_USER_SELECT,
    });
  },

  /**
   * Updates user active status and revokes all active sessions atomically
   * whenever a user is deactivated.
   */
  async setActiveStatus(
    id: string,
    isActive: boolean
  ): Promise<SafeUserRecord> {
    return prisma.$transaction(async (tx) => {
      const updated = await tx.user.update({
        where: { id },
        data: { isActive },
        select: SAFE_USER_SELECT,
      });

      if (!isActive) {
        await tx.session.deleteMany({
          where: { userId: id },
        });
      }

      return updated;
    });
  },
};
