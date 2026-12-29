# WorkSphere — Entity Relationship Diagram (ERD)

This ERD covers all **12 core entities** of WorkSphere across multi-tenancy, project/task management, team collaboration, notifications, audit logging, and AI execution tracking.

```mermaid
erDiagram
    USERS ||--o{ ORGANIZATIONS : "owns (owner_id)"
    USERS ||--o{ MEMBERSHIPS : "holds"
    ORGANIZATIONS ||--o{ MEMBERSHIPS : "has"
    USERS ||--o{ MEMBERSHIPS : "invites (invited_by)"

    ORGANIZATIONS ||--o{ TEAMS : "contains"
    TEAMS ||--o{ TEAM_MEMBERS : "includes"
    USERS ||--o{ TEAM_MEMBERS : "joins"

    ORGANIZATIONS ||--o{ PROJECTS : "owns"
    TEAMS ||--o{ PROJECTS : "leads (optional)"
    PROJECTS ||--o{ PROJECT_MEMBERS : "has"
    USERS ||--o{ PROJECT_MEMBERS : "assigned_to"

    ORGANIZATIONS ||--o{ TASKS : "scopes"
    PROJECTS ||--o{ TASKS : "contains"
    TASKS ||--o{ TASKS : "parent_of (subtasks)"
    USERS ||--o{ TASKS : "assigned (assignee_id)"
    USERS ||--o{ TASKS : "reports (reporter_id)"

    ORGANIZATIONS ||--o{ COMMENTS : "scopes"
    TASKS ||--o{ COMMENTS : "receives"
    USERS ||--o{ COMMENTS : "authors"

    ORGANIZATIONS ||--o{ ACTIVITY_LOGS : "scopes"
    PROJECTS ||--o{ ACTIVITY_LOGS : "tracks (optional)"
    TASKS ||--o{ ACTIVITY_LOGS : "tracks (optional)"
    USERS ||--o{ ACTIVITY_LOGS : "performs (actor_id)"

    ORGANIZATIONS ||--o{ NOTIFICATIONS : "scopes"
    USERS ||--o{ NOTIFICATIONS : "receives (recipient_id)"
    USERS ||--o{ NOTIFICATIONS : "triggers (actor_id)"

    ORGANIZATIONS ||--o{ AI_RUNS : "scopes"
    PROJECTS ||--o{ AI_RUNS : "context (optional)"
    TASKS ||--o{ AI_RUNS : "context (optional)"
    USERS ||--o{ AI_RUNS : "requests (requested_by)"
    USERS ||--o{ AI_RUNS : "reviews (reviewed_by)"

    USERS {
        uuid id PK
        varchar email UK
        varchar password_hash
        varchar full_name
        varchar avatar_url
        boolean is_active
        boolean is_verified
        timestamptz last_login_at
        timestamptz created_at
        timestamptz updated_at
    }

    ORGANIZATIONS {
        uuid id PK
        varchar name
        varchar slug UK
        text description
        uuid owner_id FK
        timestamptz created_at
        timestamptz updated_at
    }

    MEMBERSHIPS {
        uuid id PK
        uuid organization_id FK
        uuid user_id FK
        varchar role
        varchar status
        uuid invited_by FK
        timestamptz joined_at
        timestamptz created_at
        timestamptz updated_at
    }

    TEAMS {
        uuid id PK
        uuid organization_id FK
        varchar name
        text description
        uuid created_by FK
        timestamptz created_at
        timestamptz updated_at
    }

    TEAM_MEMBERS {
        uuid id PK
        uuid team_id FK
        uuid user_id FK
        varchar role
        timestamptz created_at
    }

    PROJECTS {
        uuid id PK
        uuid organization_id FK
        uuid team_id FK
        varchar name
        varchar key
        text description
        varchar status
        date start_date
        date end_date
        uuid created_by FK
        timestamptz created_at
        timestamptz updated_at
    }

    PROJECT_MEMBERS {
        uuid id PK
        uuid project_id FK
        uuid user_id FK
        varchar role
        timestamptz created_at
    }

    TASKS {
        uuid id PK
        uuid organization_id FK
        uuid project_id FK
        uuid parent_task_id FK
        varchar title
        text description
        varchar status
        varchar priority
        uuid assignee_id FK
        uuid reporter_id FK
        integer position
        timestamptz due_date
        timestamptz completed_at
        timestamptz created_at
        timestamptz updated_at
    }

    COMMENTS {
        uuid id PK
        uuid organization_id FK
        uuid task_id FK
        uuid author_id FK
        text body
        boolean is_edited
        timestamptz created_at
        timestamptz updated_at
    }

    ACTIVITY_LOGS {
        uuid id PK
        uuid organization_id FK
        uuid project_id FK
        uuid task_id FK
        uuid actor_id FK
        varchar action
        varchar entity_type
        uuid entity_id
        jsonb metadata
        timestamptz created_at
    }

    NOTIFICATIONS {
        uuid id PK
        uuid organization_id FK
        uuid recipient_id FK
        uuid actor_id FK
        varchar type
        varchar title
        text message
        varchar entity_type
        uuid entity_id
        boolean is_read
        timestamptz read_at
        timestamptz created_at
    }

    AI_RUNS {
        uuid id PK
        uuid organization_id FK
        uuid project_id FK
        uuid task_id FK
        uuid requested_by FK
        varchar feature_type
        varchar status
        varchar model_name
        jsonb input_payload
        jsonb output_payload
        text error_message
        integer tokens_used
        integer latency_ms
        uuid reviewed_by FK
        timestamptz reviewed_at
        timestamptz created_at
        timestamptz updated_at
    }
```
