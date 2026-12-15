# Phase 03 — CRM Management (Leads, Companies & Contacts)

## Architecture Summary
Phase 03 implements full-stack CRM record management across **Leads**, **Companies**, and **Contacts** using strict handler → service → repository layering:

1. **Validation (`src/lib/validations/crm.ts`):**
   - Normalizes emails (`trim().toLowerCase()`), validates website URLs (`http`/`https`), and enforces explicit allowlists for `sortBy` and `sortOrder`.
2. **Repositories (`src/repositories/{lead,company,contact}.repo.ts`):**
   - Server-side search, filtering, sorting, and pagination (`skip`/`take` + `count`).
   - Ownership scoping via `scopeWhereByRole(actor)` and relationship-derived access filters for Companies and Contacts. Search and access conditions are combined with `AND`, and company detail contacts/counts use the same relationship scope so Sales Representatives never view exclusive records belonging to another representative.
3. **Services (`src/services/{lead,company,contact}.service.ts`):**
   - Enforces `assertActiveUser`, `assertAdmin` (for destructive directory deletes & archiving companies/contacts), and `assertRecordAccess`.
   - Prevents Sales Representatives from reassigning leads or querying another rep's `ownerId`.
   - Validates linked `companyId`, `contactId`, and `assignedToId` before persistence.
   - Blocks destructive deletion (`409 Conflict`) whenever dependent deals, tasks, contacts, or leads exist, directing users to archive (`archivedAt`) instead.
   - Partial updates preserve omitted optional fields; clients can clear nullable fields only by explicitly sending `null` or an empty string.
4. **UI Pages (`src/app/(dashboard)/{leads,companies,contacts}`):**
   - Server-rendered initial data with per-request session validation, interactive search/filter/sort/pagination tables, create/edit dialogs (`React Hook Form` + `Zod`), confirmation dialogs, loading skeletons, empty states, and 360-degree detail pages (`/leads/[id]`, `/companies/[id]`, `/contacts/[id]`).
