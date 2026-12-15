# Dashboard Analytics API

## `GET /api/dashboard/analytics`

Requires the existing authenticated session. Returns the standard `{ data }` envelope. The server applies record ownership scope; representatives receive their own assigned leads, deals, and tasks. Admins receive workspace totals and a `team` array. Team entries contain only representative name and aggregate metrics.

### Query parameters

- `range`: `today`, `7d`, `30d` (default), `90d`, `month`, `year`, or `custom`.
- `from`, `to`: required with `range=custom`, in `YYYY-MM-DD` UTC calendar format, inclusive. Custom range maximum is 366 days. Invalid dates or reversed ranges return HTTP 400.

### Response shape

`data.range` includes the preset, inclusive ISO date strings (`from`, `to`), and `timezone: "UTC"`. `data.metrics` contains total/new/qualified leads, active deals and pipeline value, won/lost deals and won revenue, conversion rate percentage, pending/overdue/completed tasks, and task total. `data.charts` contains `leadsOverTime`, `dealsByStage`, `pipelineByStage`, `wonVsLost`, `revenueOverTime`, `leadConversion`, and `taskOverview` arrays. Admins additionally receive `data.team` with assigned/qualified leads, active deals, pipeline value, won deals/revenue, and pending/completed tasks by representative.

Unauthorized requests return 401; invalid parameters return 400 using the standard API error envelope. Unexpected failures return the standard generic 500 response.
