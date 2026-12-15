# AI API

Both endpoints require an authenticated session and a valid same-origin POST. Responses use the standard `{ data }` envelope. The server authorizes the lead using the existing lead service before collecting its context; a representative cannot use either endpoint for another representative's lead. Requests are limited to 8 per user per 10 minutes per application process.

## `POST /api/ai/leads/{id}/summary`

Body: `{}`. Returns `{ data: { summary: { facts, opportunities, missingInformation, suggestedNextActions } } }`. `facts` are model-reported CRM facts; opportunities and suggested next actions are AI suggestions. Results are not persisted.

## `POST /api/ai/leads/{id}/email-draft`

Body:

```json
{
  "type": "INTRODUCTION",
  "instructions": "Optional, up to 1000 characters"
}
```

`type` is one of `INTRODUCTION`, `FOLLOW_UP`, `MEETING_REQUEST`, or `PROPOSAL_FOLLOW_UP`. The response is `{ data: { draft: { subject, body } } }`. The browser can edit and copy the returned draft. This API never sends email.

Invalid path/body values return 400. Unauthenticated requests return 401; inaccessible leads return the existing 403/404 response. Rate limits return 429 and `Retry-After`; missing Gemini configuration returns 503; provider timeouts return 504; provider and malformed-output failures return a generic 502. Provider details and credentials are not included in error responses.
