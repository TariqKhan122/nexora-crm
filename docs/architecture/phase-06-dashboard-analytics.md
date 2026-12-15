# Phase 06: Dashboard and Analytics

## Data and access

`dashboardService` owns date parsing, UTC range boundaries, Prisma aggregation, and response construction. The page calls it for the initial 30-day view; `/api/dashboard/analytics` uses the same service after resolving the authenticated user. All lead and deal queries exclude archived records. Representative queries use the existing `scopeWhereByRole` helper for leads, deals, and assigned tasks. Admin-only team rows include active sales representatives and aggregate counts and values only; no customer, contact, or account details are selected.

## Metric definitions

- **Total / new / qualified leads:** non-archived leads created within the selected interval, classified by their current status.
- **Active deals / pipeline value:** non-archived deals in New Opportunity, In Discussion, Proposal, or Negotiation, created within the selected interval. Value is the sum of estimated values.
- **Won deals / won revenue:** non-archived deals with stage Won and `wonAt` within the selected interval; revenue sums estimated value.
- **Lost deals:** non-archived deals with stage Lost and `lostAt` within the interval.
- **Conversion rate:** won deals divided by won plus lost deals closed in the interval; zero when there are no closed deals.
- **Pending / completed tasks:** tasks due in the selected interval by current status. **Overdue** means pending and due before the current UTC day, among tasks due within the selected interval.
- **Team metrics:** the same lead/deal definitions by assigned representative. Task metrics use due dates in range and current pending/completed status.

## Date behavior and charts

Presets are evaluated against the current UTC date. Ranges use inclusive start and exclusive next-day end boundaries. Custom `from` and `to` are ISO calendar dates, both inclusive, and may span at most 366 calendar days. Future-start ranges are rejected. Lead and active pipeline charts use creation dates; won revenue uses `wonAt`; won/lost charts use close dates; task charts use due dates. Buckets are daily through 120 days and monthly for longer intervals. A selected range can contain no records; the response uses zero metrics and empty chart series.

## Query behavior

Counts and monetary totals use Prisma `groupBy`, `count`, and `aggregate`; narrow date-filtered projections feed the time series and task status summary. Admin team totals are calculated per active representative. The UI re-requests the API when the date filter changes and renders loading, retryable error, and empty chart states without synthetic values.
