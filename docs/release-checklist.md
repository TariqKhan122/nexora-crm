# NEXORA CRM release checklist

Use this checklist for a controlled release. Check each item in the target release environment and record the operator, date, and outcome in the team's release record.

## Source and dependencies

- [ ] Review the release diff and confirm only intended source, configuration, tests, and documentation are included.
- [ ] Review tracked files for `.env`, credentials, private keys, database dumps, and other secret material without printing secret values.
- [ ] Install from the lockfile with `npm ci` and review `npm audit` output.
- [ ] Review the documented ESLint 10/Next plugin peer warning and confirm the lint check passes on the release toolchain.
- [ ] Confirm the Prisma config overrides for `deepmerge-ts` 8.0.2 and `effect` 3.22.1 remain compatible with the selected Prisma release; re-evaluate them during Prisma upgrades.

## Configuration and security

- [ ] Set production `DATABASE_URL` and test that the application database user has only required privileges.
- [ ] Set a unique random `AUTH_SECRET` (32+ characters) and the canonical HTTPS `APP_URL`.
- [ ] Keep all secrets server-side; confirm none use a `NEXT_PUBLIC_` prefix.
- [ ] Keep Gemini disabled unless approved; if enabled, set the server-only API key and review customer-data handling.
- [ ] Confirm production runs with `NODE_ENV=production`, HTTPS, secure cookies, and HSTS.
- [ ] Do not use demo seed passwords, seed placeholders, or synthetic seed data in production.
- [ ] If deploying more than one app instance, replace the process-local rate limiter with a shared store before relying on login/AI quotas.

## Database and release

- [ ] Confirm the migration directory contains only reviewed migrations and matches the release schema.
- [ ] Take and verify a recoverable database backup using the database platform's documented process.
- [ ] Run `npx prisma validate` with the release environment configured.
- [ ] Apply pending migrations with `npm run db:deploy` only. Do not run `db:migrate`, `migrate reset`, `db push`, or `db:seed` in production.
- [ ] Deploy the app using the provider's controlled rollout and rollback procedure.

## Verification

- [ ] `npm run typecheck`
- [ ] `npm run lint`
- [ ] `npm run test` (including PostgreSQL integration tests against a dedicated test database)
- [ ] `npm run build`
- [ ] Check `GET /api/health` for process liveness.
- [ ] Verify a database-backed authenticated request, login/logout, role ownership, and notifications in the release environment.
- [ ] Verify AI behavior only if enabled; use a non-production lead and avoid automatic email sending.
- [ ] Confirm logs and API responses contain no credentials, session tokens, stack traces, or unnecessary customer data.
- [ ] Confirm monitoring, database backup alerts, and an operator-accessible recovery path.

## Known release constraints

- Health is liveness-only and does not validate database connectivity.
- Rate limiting is in-memory and process-local; it does not provide a shared quota across instances or restarts.
- Synthetic seed is disabled in production and is intended only for an empty local development database.
- No hosting provider, external infrastructure, Swagger UI, or deployment automation is configured by this project.
