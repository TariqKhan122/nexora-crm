import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "@/lib/api/errors";
import { hashPassword } from "@/lib/auth/password";
import {
  assertAdmin,
  type AuthenticatedUser,
} from "@/lib/permissions/rbac";
import {
  createUserSchema,
  updateUserSchema,
  updateUserStatusSchema,
} from "@/lib/validations/user";
import { userRepository, type SafeUserRecord } from "@/repositories/user.repo";

export const userService = {
  async listUsers(actor: AuthenticatedUser): Promise<SafeUserRecord[]> {
    assertAdmin(actor);
    return userRepository.listAll();
  },

  async createUser(
    actor: AuthenticatedUser,
    payload: unknown
  ): Promise<SafeUserRecord> {
    assertAdmin(actor);
    const input = createUserSchema.parse(payload);

    const existing = await userRepository.findByEmailForAuth(input.email);
    if (existing) {
      throw new ConflictError("A user with this email address already exists.");
    }

    const passwordHash = await hashPassword(input.password);
    return userRepository.createUser({
      name: input.name,
      email: input.email,
      passwordHash,
      role: input.role,
    });
  },

  async updateUser(
    actor: AuthenticatedUser,
    targetUserId: string,
    payload: unknown
  ): Promise<SafeUserRecord> {
    assertAdmin(actor);
    const input = updateUserSchema.parse(payload);

    if (input.name === undefined && input.role === undefined) {
      throw new ValidationError("Provide at least one field to update.");
    }

    const target = await userRepository.findSafeById(targetUserId);
    if (!target) {
      throw new NotFoundError("User not found.");
    }

    if (target.id === actor.id && input.role && input.role !== "ADMIN") {
      throw new ValidationError("You cannot downgrade your own admin role.");
    }

    return userRepository.updateUser(targetUserId, input);
  },

  async setUserStatus(
    actor: AuthenticatedUser,
    targetUserId: string,
    payload: unknown
  ): Promise<SafeUserRecord> {
    assertAdmin(actor);
    const input = updateUserStatusSchema.parse(payload);

    const target = await userRepository.findSafeById(targetUserId);
    if (!target) {
      throw new NotFoundError("User not found.");
    }

    if (target.id === actor.id && !input.isActive) {
      throw new ValidationError("You cannot deactivate your own account.");
    }

    return userRepository.setActiveStatus(targetUserId, input.isActive);
  },
};
