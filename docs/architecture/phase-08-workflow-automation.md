# Phase 08: Workflow Automation

## Qualified lead follow-up

The existing lead PATCH service is the only trigger. When an authorized update changes a lead from any non-`QUALIFIED` status to `QUALIFIED`, the lead repository opens a PostgreSQL transaction, locks the lead row with `SELECT ... FOR UPDATE`, reloads its current status and owner under the actor's ownership scope, and applies the update. Repeated updates after the lead is already Qualified do not trigger automation. If the update assigns an owner in the same request, the resulting lead owner is used.

The automation service requires an assigned, active owner. It creates a `PENDING` task titled `Follow up with {lead name}`, linked to the lead and assigned to that owner. The due date is the end of the UTC calendar day two days after qualification, matching the task module's date-only/end-of-day UTC convention. For example, qualification on 2026-12-15 produces a due date of 2026-12-17 at 23:59:59.999 UTC.

## Idempotency and atomicity

Lead row locking serializes concurrent status updates so only the first transaction sees a non-Qualified status. Within the lock, the service counts previous events for the lead and builds a deterministic `qualified-lead-follow-up:{leadId}:{transitionNumber}` key. `AutomationEvent.idempotencyKey` has a database unique constraint as the final duplicate guard. The lead update, event, task, and persistent owner notification all use the same Prisma transaction. Any failure rolls the entire transaction back, including the status update; the API returns an error instead of reporting success.

There are no schema changes: the existing `AutomationEvent` unique key, `Task` lead/owner relations, and `Notification` model are sufficient. Requalifying a lead after it left Qualified is a new real transition and receives the next transition key and follow-up task.

## Notifications and overdue work

Each generated task creates one `TASK_CREATED` notification in the same transaction. Its recipient is the lead owner and its link targets the generated task. Notifications are persisted; listing and marking read always scope queries by the authenticated user's id. The app bell loads the current user's notifications when opened and marks a notification read when selected.

Task lists already identify overdue pending tasks. This phase does not emit scheduled overdue reminders because the application has no background scheduler; adding a worker or cron service is outside this scoped automation. No notifications are fabricated or generated from client input.

## Authorization and failure behavior

The existing lead service checks active-user state and ownership before entering the transition repository. The transaction rechecks owner scope after acquiring the row lock. Sales representatives cannot qualify another representative's lead. Unassigned or inactive-owned leads cannot transition to Qualified because the required task cannot be assigned; the validation failure rolls back the lead status. Notification endpoints only return or update the current user's rows and return a not-found response for another user's notification.
