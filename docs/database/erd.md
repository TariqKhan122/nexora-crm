# NEXORA CRM database schema

This document reflects `prisma/schema.prisma` and the initial PostgreSQL migration. All identifiers are Prisma-generated `cuid()` strings. Prisma model names map to the plural snake-case tables shown below; scalar fields retain their schema names. Nullable relation fields are optional links.

## Entity relationship diagram

```mermaid
erDiagram
    User ||--o{ Session : sessions
    User o|--o{ Lead : owns
    User ||--o{ Deal : owns
    User ||--o{ DealStageHistory : changes
    User ||--o{ Task : owns
    User ||--o{ Activity : authors
    User ||--o{ Notification : receives
    Company o|--o{ Contact : groups
    Company o|--o{ Lead : relates
    Company o|--o{ Deal : relates
    Contact o|--o{ Lead : relates
    Contact o|--o{ Deal : relates
    Contact o|--o{ Task : relates
    Contact o|--o{ Activity : relates
    Lead o|--o{ Deal : relates
    Lead o|--o{ Task : relates
    Lead o|--o{ Activity : relates
    Deal ||--o{ DealStageHistory : records
    Deal o|--o{ Task : relates
    Deal o|--o{ Activity : relates

    User {
        string id PK
        string name
        string email UK
        string passwordHash
        UserRole role
        boolean isActive
        datetime createdAt
        datetime updatedAt
    }
    Session {
        string id PK
        string tokenHash UK
        string userId FK
        datetime expiresAt
        string userAgent
        string ipAddress
        datetime createdAt
    }
    Company {
        string id PK
        string name
        string website
        string industry
        datetime archivedAt
        datetime createdAt
        datetime updatedAt
    }
    Contact {
        string id PK
        string name
        string email
        string phone
        string companyId FK
        datetime archivedAt
        datetime createdAt
        datetime updatedAt
    }
    Lead {
        string id PK
        string fullName
        string email
        string phone
        string companyName
        LeadSource source
        LeadStatus status
        Priority priority
        string notes
        string assignedToId FK
        string companyId FK
        string contactId FK
        datetime archivedAt
        datetime createdAt
        datetime updatedAt
    }
    Deal {
        string id PK
        string title
        decimal estimatedValue
        datetime expectedCloseDate
        DealStage stage
        string assignedToId FK
        string leadId FK
        string companyId FK
        string contactId FK
        datetime wonAt
        datetime lostAt
        datetime archivedAt
        datetime createdAt
        datetime updatedAt
    }
    DealStageHistory {
        string id PK
        string dealId FK
        DealStage fromStage
        DealStage toStage
        string changedById FK
        datetime changedAt
    }
    Task {
        string id PK
        string title
        string description
        datetime dueDate
        TaskStatus status
        datetime completedAt
        string assignedToId FK
        string leadId FK
        string contactId FK
        string dealId FK
        datetime createdAt
        datetime updatedAt
    }
    Activity {
        string id PK
        ActivityType type
        string content
        string createdById FK
        string leadId FK
        string dealId FK
        string contactId FK
        datetime createdAt
        datetime updatedAt
    }
    AutomationEvent {
        string id PK
        string ruleName
        string entityType
        string entityId
        string idempotencyKey UK
        json payloadJson
        datetime processedAt
    }
    Notification {
        string id PK
        string userId FK
        NotificationType type
        string title
        string message
        string linkUrl
        boolean isRead
        datetime createdAt
    }
```

`AutomationEvent.entityType` and `entityId` are deliberately scalar audit references and do not form a database foreign key. `idempotencyKey` is unique and prevents duplicate handling of a given automation key. For qualified lead automation, the event, task, notification, and lead transition are written in one transaction.

## Entities and important fields

| Entity/table | Important fields and purpose |
| --- | --- |
| `User` / `users` | `email` unique; `passwordHash` is bcrypt output and is never returned by safe-user APIs; role and active status drive authorization. |
| `Session` / `sessions` | Stores `tokenHash`, never the raw cookie token; expiry, user agent, IP metadata; cascades when the user is deleted. |
| `Company` / `companies` | Company profile and soft-archive timestamp. |
| `Contact` / `contacts` | Contact details, optional company, and soft-archive timestamp. |
| `Lead` / `leads` | CRM intake, status/source/priority, notes, optional owner/company/contact, archive marker. |
| `Deal` / `deals` | Pipeline opportunity, `Decimal(12,2)` value, stage, expected close date, owner and optional related lead/company/contact, won/lost timestamps, archive marker. |
| `DealStageHistory` / `deal_stage_history` | Append-only stage transition record with optional prior stage, new stage, changer, and time. |
| `Task` / `tasks` | Assigned follow-up with due date and status; optional relation to at most one lead, contact, or deal enforced by service validation. |
| `Activity` / `activities` | Authored note/call/email/meeting/status log related to a lead, deal, or contact. Service validation requires exactly one parent. |
| `AutomationEvent` / `automation_events` | Rule execution record with unique idempotency key and optional JSON payload. It has no polymorphic FK. |
| `Notification` / `notifications` | Private user notification, read state, and optional application-relative link. |

## Enums

- `UserRole`: `ADMIN`, `SALES_REP`
- `LeadSource`: `WEBSITE`, `REFERRAL`, `SOCIAL_MEDIA`, `OTHER`
- `LeadStatus`: `NEW`, `CONTACTED`, `QUALIFIED`, `CONVERTED`, `LOST`
- `Priority`: `LOW`, `MEDIUM`, `HIGH`
- `DealStage`: `NEW_OPPORTUNITY`, `IN_DISCUSSION`, `PROPOSAL`, `NEGOTIATION`, `WON`, `LOST`
- `TaskStatus`: `PENDING`, `COMPLETED`, `CANCELLED`
- `ActivityType`: `NOTE`, `CALL`, `EMAIL`, `MEETING`, `STATUS_CHANGE`
- `NotificationType`: `LEAD_ASSIGNED`, `TASK_CREATED`, `TASK_OVERDUE`, `DEAL_UPDATED`

## Foreign keys and delete behavior

| Relation | Delete behavior |
| --- | --- |
| Session → User | Cascade |
| Lead → assigned User, Company, Contact | Set null |
| Contact → Company | Set null |
| Deal → assigned User | Restrict |
| Deal → Lead, Company, Contact | Set null |
| DealStageHistory → Deal | Cascade |
| DealStageHistory → changed-by User | Restrict |
| Task → assigned User | Restrict |
| Task → Lead, Contact, Deal | Set null |
| Activity → author User | Restrict |
| Activity → Lead, Deal | Cascade |
| Activity → Contact | Set null |
| Notification → User | Cascade |

CRM records are generally archived instead of deleted. The FK behavior above applies to explicit database deletion and does not replace application ownership checks.

## Unique constraints and indexes

Unique constraints: `users.email`, `sessions.tokenHash`, `automation_events.idempotencyKey`.

Indexes from Prisma schema:

- `users(role, isActive)`
- `sessions(userId)`, `sessions(expiresAt)`
- `companies(name)`, `companies(archivedAt)`
- `contacts(email)`, `contacts(companyId)`, `contacts(archivedAt)`
- `leads(fullName)`, `leads(email)`, `leads(status, source, assignedToId)`, `leads(archivedAt)`, `leads(createdAt)`
- `deals(stage, assignedToId)`, `deals(expectedCloseDate)`, `deals(wonAt)`, `deals(archivedAt)`
- `deal_stage_history(dealId, changedAt)`
- `tasks(assignedToId, status, dueDate)`, `tasks(leadId)`, `tasks(dealId)`
- `activities(leadId, createdAt)`, `activities(dealId, createdAt)`
- `automation_events(entityType, entityId)`
- `notifications(userId, isRead, createdAt)`

## Ownership model

Leads are owned through nullable `Lead.assignedToId`; deals and tasks use required `assignedToId`. Repositories scope representative queries by their own user ID and services authorize nested links before writes. Companies and contacts are shared master records; representative access to them is determined through related owned records and service checks. Notifications are always scoped to their recipient `userId`. Dashboard queries scope by role. Automation uses the lead's current owner and stores that owner in its event payload; notification delivery targets the same owner.

## Migration and seed history

The checked-in migration history currently contains one initial migration: `20261215160835_init`. No database reset is required for normal setup. `prisma/seed.ts` checks whether any users exist and skips all writes if so; otherwise it creates synthetic demo users and CRM records. Do not treat that count guard as a substitute for targeting a dedicated development database.
