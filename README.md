# NEXORA CRM

NEXORA is a role-aware sales CRM for managing leads, companies, contacts, deals, pipeline history, tasks, activities, notifications, and sales analytics. It includes optional Gemini-assisted lead summaries and email drafts, plus transactional qualified-lead follow-up automation.

## Features

- Cookie-based sessions with bcrypt password hashing and database-backed session revocation.
- Admin and Sales Representative roles with backend record ownership checks.
- CRM records, archive controls, deal-stage history, tasks, and activity timelines.
- Role-scoped dashboard analytics, private notifications, and qualified-lead follow-up automation.
- Optional server-side Gemini summaries and human-reviewed email drafts.
- Zod request validation, same-origin checks, API rate limits, and standard safe API errors.

## Technology

Next.js 16 App Router, React 19, TypeScript, Prisma 6, PostgreSQL, Zod 4, Vitest 5, Tailwind CSS 4, and Google GenAI SDK.

## Prerequisites

- Node.js `>=20.9.0` (required by the installed Next.js release).
- npm.
- PostgreSQL 14 or newer (or another PostgreSQL version supported by Prisma 6).
- Gemini API key only if AI generation is needed.

## Install and configure (PowerShell)

```powershell
npm install
Copy-Item .env.example .env
```

Edit `.env` locally. Do not commit it or paste secrets into issue reports. Variables:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string used by Prisma. |
| `AUTH_SECRET` | Random signing secret, at least 16 characters; use 32+ characters in practice. |
| `SESSION_TTL_HOURS` | Session duration, bounded by the application to 30 days. |
| `APP_URL` | Canonical application origin used for same-origin mutation validation. |
| `GEMINI_API_KEY` | Optional server-only Gemini credential; blank disables generation. |
| `GEMINI_MODEL` | Optional Gemini model name. |
| `GEMINI_TIMEOUT_MS` | Optional provider timeout, bounded by the application. |
| `SEED_ADMIN_EMAIL` | Optional synthetic seed administrator email. |
| `SEED_ADMIN_PASSWORD` | Development seed administrator password; set a unique value of at least 12 characters. |
| `SEED_REP_DEFAULT_PASSWORD` | Development seed representative password; set a different unique value of at least 12 characters. |

Never expose `GEMINI_API_KEY` or `AUTH_SECRET` through `NEXT_PUBLIC_*` variables. `.env.example` contains development placeholders only.

## Database setup

Set `DATABASE_URL` to a development database, then generate Prisma Client and apply migrations:

```powershell
npm run db:generate
npm run db:deploy
npm run db:seed
```

For local schema development, `npm run db:migrate` runs `prisma migrate dev` and creates/applies a migration if the schema changed. Use `npm run db:deploy` for an existing migration history. Before seeding a fresh development database, replace both seed password placeholders with different unique passwords of at least 12 characters. The seed is disabled when `NODE_ENV=production`, writes synthetic demo data only when no users exist, and skips an already seeded database. It is not a production bootstrap mechanism.

The initial migration is `prisma/migrations/20261215160835_init`. No later migrations are currently present. See [database ERD](docs/database/erd.md) for tables, constraints, ownership, and deletion behavior.

## Development

```powershell
npm run dev
```

Open `http://localhost:3000`. The demo seed passwords in `.env.example` are development-only defaults; override them for any shared environment.

## Quality checks

```powershell
npm run typecheck
npm run lint
npm run test
npm run build
```

PostgreSQL integration tests use `DATABASE_URL` and insert/clean up test fixtures. Run them only against a dedicated test database. AI provider behavior is mocked in tests; tests do not require Gemini credentials or incur API usage.

## Production build and server

```powershell
npm run build
npm run start
```

Deploy behind HTTPS, configure a strong `AUTH_SECRET`, set `APP_URL` to the canonical HTTPS origin, and provide a production `DATABASE_URL`. The application adds HSTS in production and uses secure, HttpOnly, SameSite=Lax session cookies. Use `npm run db:deploy` during the release migration step; do not run `db:migrate` or the demo seed in production. See [deployment guide](docs/deployment.md) and [release checklist](docs/release-checklist.md).

## Authentication and authorization

The API uses an HttpOnly signed session cookie. The database stores only a hash of the random session token. Expired or inactive-user sessions are rejected; deactivation revokes sessions. Admins can manage users and access records across owners. Sales Representatives are scoped to records they own or records related to their owned CRM data. Task assignment, nested associations, notifications, analytics, and AI lead context are checked server-side. See [OpenAPI](docs/api/openapi.yaml) and [Phase 08 API notes](docs/api/phase-08-workflow-automation.md).

## Gemini AI

AI endpoints require an authenticated, authorized user and use only the authorized lead context. The key stays server-side; provider storage is disabled; output is schema-validated; generated email drafts are returned for human review and are never sent or persisted automatically. A blank `GEMINI_API_KEY` returns a safe not-configured response.

## Project layout

```text
src/app/                 Pages and API Route Handlers
src/components/          CRM and shared interface components
src/lib/                 Auth, permissions, validation, AI, and shared utilities
src/repositories/        Prisma data access
src/services/            Business rules and ownership checks
prisma/schema.prisma     PostgreSQL schema
prisma/migrations/       Versioned database migrations
prisma/seed.ts           Synthetic demo seed
tests/unit/              Unit and service tests
tests/integration/       Route and PostgreSQL integration tests
docs/api/                API reference and OpenAPI contract
docs/database/           Database ERD
docs/architecture/       Phase implementation notes
```

## Documentation

- [OpenAPI 3.1 API description](docs/api/openapi.yaml)
- [Database schema and ERD](docs/database/erd.md)
- [Workflow automation API details](docs/api/phase-08-workflow-automation.md)
- [AI integration design](docs/architecture/phase-07-ai-integration.md)
- [Provider-neutral deployment guide](docs/deployment.md)
- [Production release checklist](docs/release-checklist.md)
