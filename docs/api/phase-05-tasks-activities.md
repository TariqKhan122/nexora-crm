# Phase 05 — Tasks & Activities API

All endpoints require an active `nexora_session` cookie. Responses follow `{ data: ... }`; collection responses include `{ meta: { pagination } }`. Validation errors return `400`, unauthenticated requests `401`, inaccessible records `403`, and missing records `404`.

## Tasks

### `GET /api/tasks`

Query parameters:

- `search`: title, description, or accessible related lead/contact/deal.
- `status`: `PENDING`, `COMPLETED`, or `CANCELLED`.
- `ownerId`: Admin filter; a Sales Representative may provide only their own ID.
- `dueFrom`, `dueTo`: inclusive `YYYY-MM-DD` due-date range.
- `bucket`: `all` (default), `upcoming`, or `overdue`. Upcoming/overdue include Pending tasks only.
- `page` (default `1`), `pageSize` (default `10`, maximum `100`).
- `sortBy`: `title`, `dueDate`, `status`, `createdAt`, or `updatedAt`; `sortOrder`: `asc` or `desc`.

Returns `{ data: { tasks, summary: { overdue, upcoming, now } }, meta: { pagination } }`. Summary counts use the viewer's task ownership scope.

### `POST /api/tasks`

Body: `title`, `dueDate` (`YYYY-MM-DD`), optional `description`, optional `assignedToId`, and zero or one of `leadId`, `contactId`, or `dealId`. The current schema requires a due date. Sales Representatives are assigned to their own tasks; Admins may assign an active user and default to themselves when the owner is omitted.

Related records must exist, be active, and be accessible to the assigned user. Returns `201 { data: { task } }` with status `PENDING`.

### `GET /api/tasks/[id]`

Returns the task, assigned user, and authorized related record. A task assigned to another representative returns `403`.

### `PATCH /api/tasks/[id]`

Updates `title`, `description`, `dueDate`, `assignedToId` (Admin only), and nullable related record IDs. Omitted fields remain unchanged. At most one related record may be set. Due dates are stored at UTC end-of-day to preserve calendar-day semantics.

### `PATCH /api/tasks/[id]/status`

Body: `{ "status": "COMPLETED" }` with one of the existing statuses. `completedAt` is stamped for `COMPLETED` and cleared for `PENDING` or `CANCELLED`. Status changes are scoped to the assigned task owner.

## Activities

### `GET /api/activities`

Query parameters: optional single `leadId`, `contactId`, or `dealId`, plus `page` and `pageSize`. With no relation filter, Admins see all activities and Sales Representatives see only activity rows attached to records they can access. Results are newest first.

Returns `{ data: { activities }, meta: { pagination } }` with the author and authorized related record.

### `POST /api/activities`

Body: `content` (1–5000 characters), optional `type` (`NOTE`, `CALL`, `EMAIL`, `MEETING`, `STATUS_CHANGE`, default `NOTE`), and exactly one of `leadId`, `contactId`, or `dealId`. The authenticated user is always recorded as the author. Inaccessible, missing, or archived related records are rejected. Activity updates and deletes are not exposed, preserving the interaction history.
