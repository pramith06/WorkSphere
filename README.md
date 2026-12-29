# WorkSphere

**AI-Powered Project Management and Team Collaboration Platform**

WorkSphere is a multi-tenant SaaS application built with a modular layered architecture, designed to help organizations and teams plan projects, track tasks on Kanban boards, collaborate in real time, monitor productivity analytics, and use human-in-the-loop AI assistance.

> **Current Phase:** Week 5 — Project & Task Management (Project Members, Nested Project Tasks, Filtering/Sorting/Pagination, Kanban Board & Derived Progress).

---

## Technology Stack

### Frontend
- **React** + **TypeScript** (Vite)
- **Tailwind CSS v4** (`@tailwindcss/vite`)
- **React Router**
- **TanStack Query**, **React Hook Form**, **Zod**, **Lucide Icons**, **Vitest** + **Testing Library**
- *(Planned in later weeks: Playwright)*

### Backend
- **Python 3.13** + **FastAPI**
- **Pydantic v2** & **Pydantic Settings**
- **SQLAlchemy 2.0** (`psycopg[binary]`)
- **Alembic** for database migrations
- **Pytest** + **HTTPX** for API testing

### Database & Infrastructure
- **PostgreSQL 16** (Docker Compose)
- **Docker** & **Docker Compose**
- **Git**

*(Redis, WebSockets, background workers, and OpenAI/Gemini AI integrations are scheduled for Weeks 6–8.)*

---

## Repository Structure

```text
WorkSphere/
├── frontend/                  # React + TypeScript + Vite + Tailwind CSS v4
│   ├── src/
│   │   ├── components/        # Reusable UI components
│   │   ├── pages/             # Route-level pages
│   │   ├── features/          # Feature modules (Week 2+)
│   │   ├── hooks/             # Custom hooks (Week 2+)
│   │   ├── services/          # Typed API client & services
│   │   ├── types/             # TypeScript interfaces
│   │   ├── layouts/           # Shared page shell layouts
│   │   ├── routes/            # React Router setup
│   │   └── utils/             # Shared helpers
│   └── package.json
├── backend/                   # FastAPI modular layered backend
│   ├── alembic/               # Alembic migration environment & versions
│   ├── alembic.ini
│   ├── app/
│   │   ├── api/v1/            # Versioned REST endpoints (/api/v1/health)
│   │   ├── core/              # Environment-driven Settings
│   │   ├── db/                # SQLAlchemy Base, engine, session dependency
│   │   ├── models/            # 12 core SQLAlchemy 2.0 ORM models
│   │   ├── schemas/           # Pydantic request/response schemas
│   │   ├── services/          # Business logic layer (Week 3+)
│   │   ├── repositories/      # Data access layer (Week 3+)
│   │   ├── websocket/         # WebSocket handlers (Week 6)
│   │   ├── workers/           # Background jobs (Week 8)
│   │   ├── tests/             # Pytest suite
│   │   └── main.py            # FastAPI app factory & CORS setup
│   └── requirements.txt
├── database/
│   └── schema.sql             # Canonical PostgreSQL DDL for 12 core entities
├── docs/                      # Architecture, ERD, DB design & roadmap docs
├── docker-compose.yml         # PostgreSQL 16 container & health check
├── .env.example               # Template environment configuration
├── .gitignore
└── README.md
```

---

## Documentation

- [Project Overview](docs/PROJECT_OVERVIEW.md)
- [Requirements](docs/REQUIREMENTS.md)
- [User Roles & RBAC](docs/USER_ROLES.md)
- [System Architecture](docs/ARCHITECTURE.md)
- [Backend Request Flow](docs/BACKEND_REQUEST_FLOW.md)
- [ER Diagram](docs/ER_DIAGRAM.md)
- [Database Design](docs/DATABASE_DESIGN.md)
- [Development Roadmap](docs/DEVELOPMENT_ROADMAP.md)

---

## Prerequisites

- **Docker** & **Docker Compose** (e.g., Docker Desktop)
- **Python 3.11+** (3.13 recommended)
- **Node.js 20+** and **npm**
- **Git**

---

## Local Setup Instructions

### 1. Configure Environment Variables

Copy `.env.example` to `.env` in the `WorkSphere/` root directory and set a local development password:

```powershell
Copy-Item .env.example .env
```

Never commit `.env` or real credentials to Git.

### 2. Start PostgreSQL with Docker Compose

From `WorkSphere/`:

```powershell
docker compose up -d postgres
docker compose ps
```

Verify the PostgreSQL container reports `healthy`.

*(Optional standalone SQL inspection: `database/schema.sql` contains the full DDL for all 12 core entities; active migrations are managed via Alembic in `backend/alembic/`.)*

### 3. Start the FastAPI Backend

From `WorkSphere/backend/`:

```powershell
# Create virtual environment (first time only)
python -m venv .venv

# Activate virtual environment (Windows PowerShell)
.\.venv\Scripts\Activate.ps1

# Install dependencies
pip install -r requirements.txt

# Apply Alembic database migrations (with PostgreSQL running)
alembic upgrade head

# Run the API server
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Verify the API & documentation at:
- Health check: `http://localhost:8000/api/v1/health`
- Interactive Swagger docs: `http://localhost:8000/docs`
- OpenAPI JSON: `http://localhost:8000/api/v1/openapi.json`

### Available Week 5 API Endpoints

- **Health:** `GET /api/v1/health`
- **Authentication:** `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`
- **Organizations & Members (Authenticated + RBAC):** `POST /api/v1/organizations`, `GET /api/v1/organizations`, `GET /api/v1/organizations/{organization_id}`, `PATCH /api/v1/organizations/{organization_id}`, `GET /api/v1/organizations/{organization_id}/members`, `POST /api/v1/organizations/{organization_id}/members`, `PATCH /api/v1/organizations/{organization_id}/members/{user_id}`, `DELETE /api/v1/organizations/{organization_id}/members/{user_id}`
- **Projects & Project Members (Authenticated + RBAC):** `POST /api/v1/projects`, `GET /api/v1/projects`, `GET /api/v1/projects/{project_id}`, `PATCH /api/v1/projects/{project_id}`, `DELETE /api/v1/projects/{project_id}`, `GET /api/v1/projects/{project_id}/members`, `POST /api/v1/projects/{project_id}/members`, `DELETE /api/v1/projects/{project_id}/members/{user_id}`
- **Tasks (Authenticated + RBAC + Filtering/Sorting/Pagination):** `POST /api/v1/projects/{project_id}/tasks`, `GET /api/v1/projects/{project_id}/tasks`, `POST /api/v1/tasks`, `GET /api/v1/tasks`, `GET /api/v1/tasks/{task_id}`, `PATCH /api/v1/tasks/{task_id}`, `DELETE /api/v1/tasks/{task_id}`

### Alembic Migration Commands

From `WorkSphere/backend/`:

```powershell
# Inspect current migration head
alembic heads

# Upgrade database to latest revision
alembic upgrade head

# Generate offline SQL preview
alembic upgrade head --sql

# Roll back one revision
alembic downgrade -1
```

### Testing & Verification Commands

```powershell
# Backend tests (from WorkSphere/backend/)
pytest -v

# Frontend Vitest tests, TypeScript check & production build (from WorkSphere/frontend/)
npm test
npx tsc -b
npm run build
```

### 4. Start the React Frontend

From `WorkSphere/frontend/`:

```powershell
# Install dependencies (first time only)
npm install

# Start Vite development server
npm run dev
```

Open `http://localhost:5173` in your browser. The landing shell will automatically query `GET /api/v1/health` and display live backend and PostgreSQL connection status.
