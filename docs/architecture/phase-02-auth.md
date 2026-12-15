# Phase 02 — Authentication, Sessions & RBAC Architecture

## Session Model
- **Password Hashing:** `bcryptjs` with cost factor `12` (`src/lib/auth/password.ts`).
- **Session Issuance:** On valid login, a 32-byte cryptographically random token is generated, hashed with SHA-256 before persistence in the PostgreSQL `sessions` table, and wrapped in an HMAC-SHA256 signed HTTP-only cookie (`nexora_session`, `SameSite=Lax`, `Secure` in production).
- **Session Validation:**
  1. `src/proxy.ts` enforces cookie presence on protected dashboard routes and redirects unauthenticated requests to `/login`.
  2. Server Components (`src/app/(dashboard)/layout.tsx`) and API route handlers (`requireRequestUser`) verify the HMAC signature with `crypto.timingSafeEqual`, look up the hashed token in PostgreSQL, verify `expiresAt > now()`, and verify `user.isActive === true`.
- **Atomic Deactivation:** Calling `PATCH /api/users/:id/status` with `{ isActive: false }` runs inside `prisma.$transaction`, updating `isActive` and deleting all `sessions` rows for that user atomically.

## Authorization Rules
- **Admin (`ADMIN`):** Full CRM read/write access plus user provisioning and activation/deactivation via `/api/users` and `/settings`.
- **Sales Representative (`SALES_REP`):** Blocked (`403 Forbidden`) from Admin user management endpoints and strictly scoped via `scopeWhereByRole` and `assertRecordAccess` to records assigned to their `user.id`.
