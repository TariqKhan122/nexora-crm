# Phase 04 — Deals API

All endpoints require an active `nexora_session` cookie. JSON responses use `{ data: ... }`; collection responses also include `{ meta: { pagination } }`. Validation errors return `400`, unauthenticated requests `401`, inaccessible records `403`, missing records `404`, and concurrent stage conflicts `409`.

## `GET /api/deals`

Query parameters:

- `search`: matches deal title, accessible company name, or accessible linked lead name/email.
- `stage`: `NEW_OPPORTUNITY`, `IN_DISCUSSION`, `PROPOSAL`, `NEGOTIATION`, `WON`, or `LOST`.
- `ownerId`: Admin filter. A representative may request only their own ID; another owner returns `403`.
- `companyId`, `leadId`: exact relationship filters.
- `expectedCloseFrom`, `expectedCloseTo`: optional inclusive `YYYY-MM-DD` date bounds.
- `page` (default `1`), `pageSize` (default `10`, maximum `100`).
- `sortBy`: `title`, `estimatedValue`, `expectedCloseDate`, `stage`, `createdAt`, or `updatedAt`.
- `sortOrder`: `asc` or `desc`.
- `includeArchived=true`: Admin only; representative lists always omit archived deals.

Returns `{ data: { deals }, meta: { pagination } }`. Related lead/company/contact data is included only when authorized for the deal owner.

## `POST /api/deals`

Body fields: `title`, `estimatedValue`, optional `expectedCloseDate` (`YYYY-MM-DD` or `null`), optional `stage`, optional `assignedToId`, and optional nullable `leadId`, `companyId`, and `contactId`.

Representatives are assigned to their own deals; supplying another owner is forbidden. Admins may assign an active user and default to themselves if `assignedToId` is omitted. Linked records must be active and accessible to the target deal owner. The initial stage history entry is created atomically with the deal. Returns `201 { data: { deal } }`.

## `GET /api/deals/[id]`

Returns `{ data: { deal } }` with accessible relationships and stage history, newest event first. An unauthorized representative receives `403` even when the record ID is known.

## `PATCH /api/deals/[id]`

Updates `title`, `estimatedValue`, `expectedCloseDate`, `assignedToId` (Admin only), nullable relationship IDs, or `archived: boolean`. Omitted fields are preserved. Stage changes must use the dedicated endpoint so the audit event cannot be bypassed. Deals are archived/restored with `archivedAt`; permanent deletion is not exposed.

## `PATCH /api/deals/[id]/stage`

Body: `{ "stage": "PROPOSAL" }` using one of the six stage values. The deal update and `DealStageHistory` insertion commit together. A transition to the current stage is a no-op and does not add history. Concurrent stale transitions return `409`. Won/Lost transitions update the current `wonAt`/`lostAt` fields while preserving the full history.
