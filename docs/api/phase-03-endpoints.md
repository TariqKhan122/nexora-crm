# Phase 03 — Leads, Companies & Contacts API Reference

All endpoints require an active `nexora_session` HTTP-only cookie (`401 Unauthorized` when missing/invalid/expired).

## Leads
- **`GET /api/leads`**
  - Query params: `search`, `status` (`NEW|CONTACTED|QUALIFIED|CONVERTED|LOST`), `source` (`WEBSITE|REFERRAL|SOCIAL_MEDIA|OTHER`), `priority` (`LOW|MEDIUM|HIGH`), `ownerId` (Admin only; `403` if Sales Rep requests another owner), `includeArchived` (`true|false`, Admin only), `page` (default `1`), `pageSize` (`1–100`, default `10`), `sortBy` (`fullName|email|status|priority|source|createdAt|updatedAt`), `sortOrder` (`asc|desc`).
  - Returns `{ data: { leads }, meta: { pagination } }`.
- **`POST /api/leads`**
  - Body: `fullName`, `email`, `phone?`, `companyName?`, `companyId?`, `contactId?`, `source?`, `status?`, `priority?`, `notes?`, `assignedToId?` (Admin only; Sales Reps are automatically assigned as owner and receive `403` if specifying another user).
  - Returns `201 { data: { lead } }`.
- **`GET /api/leads/[id]`**
  - Returns full lead profile with assigned owner, linked company/contact, and authorized read-only deals, tasks, and activities (`403` if Sales Rep does not own lead).
- **`PATCH /api/leads/[id]`**
  - Updates lead fields or sets `archived: boolean` (`archivedAt`). Sales Reps cannot reassign `assignedToId`.
- **`DELETE /api/leads/[id]`**
  - Safely deletes only if no deals or tasks reference the lead (`409 Conflict` otherwise).

## Companies
- **`GET /api/companies`** — Paginated/sorted directory (`search`, `includeArchived`, `page`, `pageSize`, `sortBy`, `sortOrder`). Scoped for Sales Reps to companies linked to their own records or unassociated companies.
- **`POST /api/companies`** — Creates company (`name`, `website?`, `industry?`).
- **`GET /api/companies/[id]`** — Returns company details plus associated contacts and authorized leads/deals (`403` if exclusive to another rep).
- **`PATCH /api/companies/[id]`** — Updates company details (Admin only for `archived`).
- **`DELETE /api/companies/[id]`** — Admin only; returns `409 Conflict` if contacts, leads, or deals reference the company.

## Contacts
- **`GET /api/contacts`** — Paginated/sorted directory (`search`, `companyId`, `includeArchived`, `page`, `pageSize`, `sortBy`, `sortOrder`).
- **`POST /api/contacts`** — Creates contact (`name`, `email`, `phone?`, `companyId?`) after verifying company exists and is accessible.
- **`GET /api/contacts/[id]`** — Returns contact details, linked company, and authorized leads/deals.
- **`PATCH /api/contacts/[id]`** — Updates contact details (Admin only for `archived`).
- **`DELETE /api/contacts/[id]`** — Admin only; returns `409 Conflict` if leads, deals, tasks, or activities reference the contact.
