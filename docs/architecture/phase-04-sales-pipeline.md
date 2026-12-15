# Phase 04 — Deals & Sales Pipeline

## Architecture

Deal requests use the established route handler → service → repository structure. The existing `Deal` and `DealStageHistory` Prisma models are used without schema changes. Deal details do not expose history mutation endpoints; history entries are append-only through deal creation and transactional stage changes.

The supported stages map directly to `DealStage`:

| Database value | Display label |
| --- | --- |
| `NEW_OPPORTUNITY` | New Opportunity |
| `IN_DISCUSSION` | In Discussion |
| `PROPOSAL` | Proposal |
| `NEGOTIATION` | Negotiation |
| `WON` | Won |
| `LOST` | Lost |

Creation stores the requested starting stage and an initial history record with `fromStage: null`. `PATCH /api/deals/[id]/stage` conditionally updates the current stage and inserts its history event in one Prisma transaction. Repeating the current stage creates no event. Archived deals must be restored before a stage transition. Stage history records the actor and database timestamp. `wonAt` and `lostAt` reflect the current outcome and are cleared when the deal moves to another stage.

Deal values use the existing `estimatedValue DECIMAL(12,2)` field; the UI formats values as USD. The schema has no deal notes/description field, so Phase 04 does not add one. Expected close dates are optional calendar dates. Archive uses the existing `archivedAt` field; there is no permanent delete endpoint, so tasks, activities, and stage history remain attached.

## Authorization and relationships

- Every endpoint requires the existing active session.
- Admin users can list and manage all deals, assign any active user, and include archived records in list results.
- Sales Representatives only list, retrieve, update, archive, or transition their own deals. An `ownerId` filter for another representative returns `403`.
- Representatives cannot select another owner. The service resolves relationship access using the target deal owner, including when an Admin assigns a deal.
- Leads, companies, and contacts are checked for access and archive state before a new link is saved. Inaccessible nested relationships are omitted from responses, including their identifiers. Search and relationship filters remain inside the deal owner scope.
- Stage changes are authorized against the deal in the repository as well as the service. A conditional update prevents concurrent requests from writing history for a stale previous stage.

## Validation

Titles are required (2–160 characters). Estimated value must be finite, non-negative, fit the database precision, and use at most two decimal places. Expected close dates use `YYYY-MM-DD` and must be real calendar dates. List sorting accepts only the documented allowlist. Omitted PATCH fields are left unchanged; nullable relations and dates can be cleared explicitly with `null`.
