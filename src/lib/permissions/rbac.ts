import type { UserRole } from "@prisma/client";
import { ForbiddenError } from "@/lib/api/errors";

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export function assertActiveUser(user: AuthenticatedUser): void {
  if (!user.isActive) {
    throw new ForbiddenError("Your account has been deactivated.");
  }
}

export function assertAdmin(user: AuthenticatedUser): void {
  assertActiveUser(user);
  if (user.role !== "ADMIN") {
    throw new ForbiddenError("Administrator access is required.");
  }
}

/**
 * Checks whether the actor can view or mutate a record owned by `ownerId`.
 * Admins can access all records; Sales Reps can only access records explicitly assigned to them.
 */
export function canAccessOwnedRecord(
  user: AuthenticatedUser,
  ownerId: string | null | undefined
): boolean {
  if (!user.isActive) return false;
  if (user.role === "ADMIN") return true;
  if (!ownerId) return false;
  return ownerId === user.id;
}

export function assertRecordAccess(
  user: AuthenticatedUser,
  ownerId: string | null | undefined,
  resourceLabel = "record"
): void {
  assertActiveUser(user);
  if (!canAccessOwnedRecord(user, ownerId)) {
    throw new ForbiddenError(
      `You do not have permission to access this ${resourceLabel}.`
    );
  }
}

/**
 * Returns a Prisma `where` filter scoping records to the current user when
 * the actor is a Sales Representative.
 */
export function scopeWhereByRole(
  user: AuthenticatedUser,
  ownerField = "assignedToId"
): Record<string, string> {
  if (user.role === "ADMIN") {
    return {};
  }
  return { [ownerField]: user.id };
}
