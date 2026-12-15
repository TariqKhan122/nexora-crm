# Phase 05 — Tasks & Activities

## Architecture

Phase 05 uses the existing `Task`, `TaskStatus`, `Activity`, and `ActivityType` models with the established handler → service → repository structure. The schema already requires `Task.dueDate`; the UI treats it as a calendar date and stores it at the end of that UTC day so a task remains due throughout its due date. No database migration or schema change was required.

Tasks support title, optional description, assigned user, due date, status, timestamps, and at most one related lead, contact, or deal. `PENDING`, `COMPLETED`, and `CANCELLED` are persisted in the existing enum. The status endpoint updates status and `completedAt` in one database update; completing stamps the time, and returning to Pending or Cancelled clears it.

Activities support the existing Note, Call, Email, Meeting, and Status Change types. Each new activity must point to exactly one lead, contact, or deal. The authenticated actor is stored as `createdBy`; client ownership values are ignored because no author ID is accepted. Activities are append-only through the API and timelines show newest first.

## Authorization

- Every API call requires an active session.
- Administrators can query all tasks and activities, and assign tasks to active users.
- Sales Representatives can list, retrieve, update, and change status only for tasks assigned to themselves. They cannot assign a task to another user or use another user's owner filter.
- Task links and activity targets are checked with Phase 02/03/04 ownership and relationship helpers before writes. Archived records cannot receive new tasks or activities.
- Activity lists are scoped through their lead, deal, or contact relationship. Related record data and IDs are removed from responses if the current viewer cannot access that relationship.

## Task queries and dates

Task lists support text search, status, owner, due date range, upcoming/overdue bucket, pagination, and an explicit sort allowlist. Upcoming and overdue summary counts are scoped to the current viewer. Overdue and upcoming buckets include only Pending tasks. Due date range bounds are inclusive.

## Activity history

`GET /api/activities` returns the viewer's authorized timeline; supplying `leadId`, `contactId`, or `dealId` filters it to one accessible entity. Lead, Contact, and Deal detail pages include their persistent Activity rows and provide a form that writes through `POST /api/activities`.
