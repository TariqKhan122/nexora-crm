# Workflow Automation API

## Lead qualification

### `PATCH /api/leads/{id}`

The existing authenticated lead update endpoint triggers automation when `status` changes from a non-`QUALIFIED` value to `QUALIFIED`. No client-supplied automation fields are accepted or needed. On a successful transition that creates a follow-up, the standard response includes:

```json
{
  "data": {
    "lead": { "id": "...", "status": "QUALIFIED" },
    "automation": {
      "followUpTask": {
        "id": "...",
        "title": "Follow up with ...",
        "dueDate": "...",
        "status": "PENDING"
      }
    }
  }
}
```

Non-qualifying updates and repeat updates to an already Qualified lead return the existing `{ data: { lead } }` shape with no automation member. Due dates are stored at 23:59:59.999 UTC two calendar days after the UTC qualification date. Unassigned or inactive-owned leads return a validation error and remain in their previous status because the update and automation share one transaction. Authentication, ownership checks, and same-origin protection follow the existing lead PATCH behavior.

## Notifications

- `GET /api/notifications` returns the current user's latest 20 notifications and unread count.
- `PATCH /api/notifications/{id}` accepts `{ "isRead": true }` or `{ "isRead": false }` and only updates a notification owned by the authenticated user.

Both endpoints use the standard `{ data }` response envelope. Marking another user's notification returns the standard not-found response without revealing that notification's existence. Qualification notifications link to their generated task. No overdue reminder endpoint or scheduled delivery is provided.
