# Deployment guide

This guide describes a provider-neutral deployment of the current Next.js App Router application and PostgreSQL database. No hosting platform, infrastructure, container, or external service is provisioned by this repository.

## Runtime requirements

- Node.js `>=20.9.0` (from the installed Next.js package engine range).
- npm and the checked-in `package-lock.json` (`npm ci` for reproducible installation).
- PostgreSQL with a version supported by Prisma ORM 6.
- A persistent HTTPS origin for production. Set `APP_URL` to that exact origin, including scheme and any non-default port.
- A unique `AUTH_SECRET` of at least 32 random characters for production (the code enforces a 16-character minimum).
- `GEMINI_API_KEY` only when enabling AI endpoints.

## Environment variables

Set server-side environment variables in the hosting runtime's secret/configuration manager. Do not add secrets to `NEXT_PUBLIC_*`, source control, build artifacts, or browser configuration.

| Name | Required | Production guidance |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection URL for Prisma. Use the production database and a least-privilege application account. |
| `AUTH_SECRET` | Yes | Unique random signing key, minimum 16 characters enforced; use at least 32 random characters. Rotating it invalidates existing signed cookies. |
| `APP_URL` | Yes operationally | Canonical public HTTPS origin, e.g. `https://crm.example.com`; used to validate mutation Origin/Referer. |
| `SESSION_TTL_HOURS` | No | Defaults to 24; invalid/non-positive values use the default; maximum is 720 hours. |
| `GEMINI_API_KEY` | No | Keep server-only. Omit/leave blank to disable AI generation. |
| `GEMINI_MODEL` | No | Defaults to the configured code fallback when unset. |
| `GEMINI_TIMEOUT_MS` | No | Defaults to 15 seconds and is bounded to 1–60 seconds. |
| `SEED_ADMIN_EMAIL` | Development seed only | Synthetic administrator email; never use the demo seed in production. |
| `SEED_ADMIN_PASSWORD` | Development seed only | Unique password of at least 12 characters; do not use placeholders. |
| `SEED_REP_DEFAULT_PASSWORD` | Development seed only | Different unique password of at least 12 characters; do not use placeholders. |

`.env.example` lists these values with placeholders. Copy it only for local development and replace the seed password placeholders before running the demo seed. Do not copy development seed credentials into production.

## Build and start

From a clean checkout of the release source:

```powershell
npm ci
npm run db:generate
npm run typecheck
npm run lint
npm run test
npm run build
npm run start
```

Provide required environment variables to the runtime. The build uses Next.js 16.5.1 and the default Turbopack production build. The process is started with `npm run start` (`next start`); a reverse proxy or hosting platform should terminate HTTPS and preserve the public host and scheme expected by `APP_URL`.

## Database migration procedure

1. Confirm `DATABASE_URL` points to the intended production database and `APP_URL`/auth secrets are configured in the release environment.
2. Back up the database using the database provider's supported backup procedure and confirm recovery access before applying a migration.
3. Run `npx prisma validate` against the configured environment.
4. Apply only checked-in migrations with `npm run db:deploy` (`prisma migrate deploy`). This repository currently contains one initial migration, `20261215160835_init`.
5. Start or roll out the application release and verify the liveness endpoint and an authenticated database-backed workflow.

`npm run db:migrate` runs the development command `prisma migrate dev`; do not use it for production deployment. Do not run `prisma migrate reset`, `db push`, or the synthetic seed in production. The demo seed exits before database access when `NODE_ENV=production`; in development it skips all writes when any users already exist and requires explicit, distinct seed passwords before creating demo records.

## Sessions, headers, and secrets

Production session cookies are `HttpOnly`, `Secure`, `SameSite=Lax`, scoped to `/`, and expire with the session record. HSTS is added when `NODE_ENV=production`; deploy only behind HTTPS. `X-Content-Type-Options`, frame protection, referrer policy, and a restrictive permissions policy are also configured. The production health route reports liveness metadata and does not confirm PostgreSQL availability.

Gemini calls are server-side, provider storage is disabled, provider errors are sanitized, and AI outputs are validated. Email drafts are returned for review, never sent or automatically persisted. Review access to external AI processing under the organization's customer-data policy before enabling it.

## Scaling and operations

The login and AI rate limiter is process-local memory. It resets on restart and is not shared across workers or instances. A single-process deployment uses the current behavior; before using multiple app instances, replace it with a shared rate-limit store and verify the resulting limits. The session records themselves are PostgreSQL-backed and shared.

Health is a liveness endpoint only (`GET /api/health`); it does not query the database. Configure platform-level monitoring for process availability and separately exercise an authenticated, database-backed request. Production Prisma logs are limited to errors; API error responses intentionally hide unrecognized exception details. Route/API health should not be treated as proof that backups, migrations, or Gemini access are functioning.

## Dependency advisory notes

The project pins Prisma ORM 6.19.3. The lockfile scopes overrides for `@prisma/config` to `deepmerge-ts` 8.0.2 and `effect` 3.22.1, the patched versions for [GHSA-ggr8-5vv4-36mx](https://github.com/advisories/GHSA-ggr8-5vv4-36mx) and [GHSA-7589-6fvf-x4pw](https://github.com/advisories/GHSA-7589-6fvf-x4pw). Prisma's config package previously pinned the vulnerable versions. Its config merge call uses plain configuration objects; the [upstream Prisma dependency update](https://github.com/prisma/prisma/pull/30189) adopts the same `deepmerge-ts` major update. These are Prisma CLI/configuration dependencies, not code called by CRM API requests. The overrides should be re-evaluated when upgrading Prisma and removed once the installed Prisma release includes patched compatible dependencies.

Run `npm audit` as part of release review. Do not use `npm audit fix --force` or downgrade Prisma to silence advisories.

The current `eslint-config-next@16.5.1` install includes React/import plugins whose declared peer ranges stop at ESLint 9, while the project uses ESLint 10. `npm ci` therefore prints peer override warnings and `npm ls eslint --all` marks those peer edges invalid; `npm run lint` passes on the current toolchain. ESLint 9.39.5 was rejected by npm as no longer supported, so the project keeps ESLint 10 pending a compatible Next ESLint plugin release. Recheck this peer compatibility when updating Next.js or its lint config.
