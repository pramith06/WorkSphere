# WorkSphere — System Architecture

## 1. High-Level Architecture

WorkSphere uses a decoupled client-server architecture with a React SPA frontend communicating over versioned REST APIs (`/api/v1`) and WebSockets (Week 6) with a modular FastAPI backend backed by PostgreSQL (and Redis in Week 8).

```text
+---------------------------+          HTTPS / REST (/api/v1)          +-----------------------------+
|   Frontend (React + TS)   |  <-------------------------------------->  |     Backend (FastAPI)       |
|  Vite + Tailwind + Router |          WebSockets (Week 6+)              |  Layered Modular Architecture |
+---------------------------+                                            +--------------+--------------+
                                                                                        |
                                                      +---------------------------------+---------------------------------+
                                                      |                                 |                                 |
                                                      v                                 v                                 v
                                           +---------------------+           +---------------------+           +---------------------+
                                           |   PostgreSQL 16     |           |   Redis (Week 8)    |           |  AI API (Week 7)    |
                                           |  Primary Data Store |           |  Cache & Job Queue  |           |  OpenAI / Gemini    |
                                           +---------------------+           +---------------------+           +---------------------+
```

---

## 2. Backend Layered Architecture

The FastAPI backend (`backend/app/`) follows a strict inward dependency direction so business logic stays independent of HTTP transport and ORM internals:

```text
HTTP Request
   │
   ▼
1. API Layer (app/api/v1/endpoints/)
   - Parses route/query/body inputs, applies FastAPI dependencies (auth, DB session).
   - Never writes raw SQL or embeds complex business rules.
   │
   ▼
2. Schema Layer (app/schemas/)
   - Pydantic v2 request/response DTOs.
   - Enforces strict input validation and shapes safe API outputs (never leaks password_hash).
   │
   ▼
3. Service Layer (app/services/)
   - Implements business rules, authorization checks, transaction boundaries, and AI orchestration.
   │
   ▼
4. Repository Layer (app/repositories/)
   - Encapsulates SQLAlchemy 2.0 queries, tenant filtering (organization_id), and pagination.
   │
   ▼
5. Model & Database Layer (app/models/, app/db/)
   - SQLAlchemy 2.0 declarative models, session factory, and Alembic migrations.
```

### Supporting Backend Packages
- `app/core/`: Environment-driven `Settings` (Pydantic Settings), security helpers (Week 4), and logging/exceptions.
- `app/websocket/`: WebSocket connection manager and event broadcasters (Week 6).
- `app/workers/`: Background task definitions for emails, reports, and heavy AI runs (Week 8).

---

## 3. Frontend Architecture

The React frontend (`frontend/src/`) separates shared infrastructure from domain features:

- `components/`: Reusable UI primitives (buttons, cards, status badges, form controls).
- `layouts/`: Application shells (navigation chrome, responsive page containers).
- `pages/`: Route-level page components.
- `features/`: Domain-specific modules (introduced in Week 2+: auth, projects, tasks, analytics, AI).
- `services/`: Typed HTTP/API client modules communicating with `/api/v1`.
- `hooks/`: Custom React hooks and TanStack Query wrappers.
- `routes/`: Central React Router route definitions.
- `types/`: Shared TypeScript interfaces matching backend schemas.
- `utils/`: Pure helper functions (formatting, error normalization).

---

## 4. Key Architectural Decisions (Week 1)

1. **API Versioning (`/api/v1`):** All backend endpoints live under `/api/v1` from day one so future breaking API revisions can coexist under `/api/v2`.
2. **PostgreSQL + Alembic as Migration Source of Truth:** `database/schema.sql` provides a clean standalone SQL specification, while `backend/alembic/` manages incremental versioned schema migrations in active development.
3. **Psycopg 3 (`psycopg[binary]`) with SQLAlchemy 2.0:** Provides reliable cross-platform installation (including Windows) and supports both synchronous sessions now and asynchronous upgrades later without changing drivers.
4. **Human-in-the-Loop AI Safety (`ai_runs`):** AI services in Week 7 will only read data through authorized service methods (never raw SQL) and persist proposals in `ai_runs` for explicit user approval before modifying `tasks` or `projects`.
5. **Tailwind CSS v4 (`@tailwindcss/vite`):** Uses the Vite-native plugin with minimal configuration overhead.
