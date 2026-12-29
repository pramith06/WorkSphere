# WorkSphere — Backend Architecture & Request Flow

This document summarizes how requests travel through the Week 3 backend layered architecture.

## End-to-End Flow

```text
React UI / TanStack Query (frontend/src/hooks/useWorkspaceApi.ts)
   │  Typed HTTP JSON via frontend/src/services/apiClient.ts
   ▼
FastAPI Route (backend/app/api/v1/endpoints/*.py)
   │  Parses path/query/body params; injects Service via api/dependencies.py
   ▼
Pydantic v2 Schema (backend/app/schemas/*.py)
   │  Validates input types, enums, string lengths, and date ranges (HTTP 422 on error)
   ▼
Service Layer (backend/app/services/*.py)
   │  Enforces business rules, cross-entity checks, and raises AppError (404 / 409 / 422)
   ▼
Repository Layer (backend/app/repositories/*.py)
   │  Executes SQLAlchemy 2.0 queries, filters, pagination, and commits
   ▼
SQLAlchemy 2.0 ORM & Session (backend/app/models/*.py, app/db/session.py)
   │  Translates ORM models into parameterized SQL over pooled connections
   ▼
PostgreSQL 16 (docker-compose.yml, managed via backend/alembic/versions/)
```

## Temporary Week 3 Limitation (Pre-Auth)

- Authentication, JWT tokens, and RBAC guards are scheduled for **Week 4**.
- In Week 3, `POST /api/v1/organizations` accepts an optional `owner_id` (falling back to a default placeholder user row so `organizations.owner_id` satisfies `NOT NULL` + `FK -> users(id)`).
- Project and task endpoints do not enforce caller authentication or tenant authorization yet; the service and repository methods are structured so Week 4 `current_user` and membership checks drop cleanly into the service boundary.
