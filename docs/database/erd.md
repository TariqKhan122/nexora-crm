# NEXORA CRM — Database Schema & ERD

## Entity Relationship Diagram

```mermaid
erDiagram
    User ||--o{ Session : "owns"
    User ||--o{ Lead : "assignedTo"
    User ||--o{ Deal : "assignedTo"
    User ||--o{ DealStageHistory : "changedBy"
    User ||--o{ Task : "assignedTo"
    User ||--o{ Activity : "createdBy"
    User ||--o{ Notification : "receives"

    Company ||--o{ Contact : "employs"
    Company ||--o{ Lead : "associatedWith"
    Company ||--o{ Deal : "associatedWith"

    Contact ||--o{ Lead : "linkedTo"
    Contact ||--o{ Deal : "primaryContact"
    Contact ||--o{ Task : "relatedTo"
    Contact ||--o{ Activity : "relatedTo"

    Lead ||--o{ Deal : "convertsTo"
    Lead ||--o{ Task : "followUp"
    Lead ||--o{ Activity : "logs"

    Deal ||--o{ DealStageHistory : "tracks"
    Deal ||--o{ Task : "followUp"
    Deal ||--o{ Activity : "logs"

    User {
        string id PK
        string name
        string email UK
        string passwordHash
        enum role "ADMIN | SALES_REP"
        boolean isActive
        datetime createdAt
        datetime updatedAt
    }

    Session {
        string id PK
        string tokenHash UK
        string userId FK
        datetime expiresAt
        datetime createdAt
    }

    Company {
        string id PK
        string name
        string website
        string industry
        datetime archivedAt
    }

    Contact {
        string id PK
        string name
        string email
        string phone
        string companyId FK
        datetime archivedAt
    }

    Lead {
        string id PK
        string fullName
        string email
        string phone
        enum source
        enum status
        enum priority
        string assignedToId FK
        string companyId FK
        string contactId FK
        datetime archivedAt
    }

    Deal {
        string id PK
        string title
        decimal estimatedValue
        datetime expectedCloseDate
        enum stage
        string assignedToId FK
        string leadId FK
        string companyId FK
        string contactId FK
    }

    DealStageHistory {
        string id PK
        string dealId FK
        enum fromStage
        enum toStage
        string changedById FK
        datetime changedAt
    }

    Task {
        string id PK
        string title
        datetime dueDate
        enum status
        string assignedToId FK
        string leadId FK
        string contactId FK
        string dealId FK
    }

    Activity {
        string id PK
        enum type
        string content
        string createdById FK
        string leadId FK
        string dealId FK
        string contactId FK
    }

    AutomationEvent {
        string id PK
        string ruleName
        string entityType
        string entityId
        string idempotencyKey UK
        datetime processedAt
    }

    Notification {
        string id PK
        string userId FK
        enum type
        string title
        boolean isRead
    }
```
