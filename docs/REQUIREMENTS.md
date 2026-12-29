# WorkSphere — Functional & Non-Functional Requirements

## 1. Functional Requirements

### Module 1: Authentication & User Management
- **FR-1.1:** Users can register with email, full name, and password.
- **FR-1.2:** Passwords must be hashed using a strong adaptive algorithm (e.g., Argon2 or bcrypt).
- **FR-1.3:** Users authenticate via short-lived JWT access tokens and revocable refresh tokens.
- **FR-1.4:** Users can view/update their profile, log out (revoking refresh tokens), and reset passwords.

### Module 2: Organization & Team Management
- **FR-2.1:** Authenticated users can create organizations and automatically become the organization `owner`.
- **FR-2.2:** Owners and admins can invite members, change roles (`owner`, `admin`, `member`), and suspend/remove members.
- **FR-2.3:** Organizations can contain multiple teams with assigned team leads and members.
- **FR-2.4:** Every organization-owned resource must enforce strict organization-level data isolation.

### Module 3: Project Management
- **FR-3.1:** Authorized members can create, edit, archive, and delete projects within an organization.
- **FR-3.2:** Projects support descriptions, unique project keys, start/end dates, lifecycle statuses, and project member assignments.
- **FR-3.3:** Project completion percentage is derived from task completion progress.

### Module 4: Task Management
- **FR-4.1:** Users can create, update, reorder, and delete tasks and subtasks within a project.
- **FR-4.2:** Tasks support statuses (`todo`, `in_progress`, `in_review`, `completed`), priorities (`low`, `medium`, `high`, `urgent`), assignees, and deadlines.
- **FR-4.3:** Tasks support server-side search, multi-criteria filtering, sorting, pagination, and a Kanban board UI.

### Module 5: Team Collaboration
- **FR-5.1:** Users can post and edit comments on tasks.
- **FR-5.2:** Significant entity mutations generate immutable entries in `activity_logs`.
- **FR-5.3:** Users receive notifications for assignments, mentions/comments, and approaching deadlines.
- **FR-5.4:** Task and notification changes broadcast to connected organization/project clients over WebSockets.

### Module 6: Analytics & Reporting
- **FR-6.1:** Organization and project dashboards compute total projects, completed projects, pending tasks, overdue tasks, and completion percentages.
- **FR-6.2:** Team workload and productivity metrics aggregate task counts by assignee and status.
- **FR-6.3:** Weekly project reports summarize progress, blockers, and completed deliverables.

### Module 7: AI Assistant (Human-in-the-Loop)
- **FR-7.1 — AI Task Generator:** Convert project descriptions into structured task/subtask proposals.
- **FR-7.2 — AI Project Assistant:** Answer natural-language questions using authorized application services (never raw SQL).
- **FR-7.3 — AI Discussion Summarizer:** Summarize task comment threads into key decisions and action items.
- **FR-7.4 — AI Priority Suggestions:** Recommend task priorities based on deadlines and project context.
- **FR-7.5 — AI Report Generator:** Draft weekly project summaries.
- **FR-7.6 — Safety Rule:** All AI runs are logged in `ai_runs`; AI outputs must be schema-validated and reviewed by a user before mutating domain records.

---

## 2. Non-Functional Requirements

| Category | Requirement |
| --- | --- |
| **Security** | No plaintext secrets in Git; server-side tenant & RBAC validation on every request; input validation via Pydantic & Zod; CORS restricted to allowed origins. |
| **Multi-Tenancy** | Tenant (`organization_id`) verified from authenticated membership context—never trusted solely from client payloads. |
| **Maintainability** | Strict layered backend (`api -> schemas -> services -> repositories -> models`) and feature-organized React frontend. |
| **Reliability** | Relational integrity via PostgreSQL FKs, check constraints, and Alembic migrations; graceful error responses. |
| **Performance** | Indexed foreign keys and composite query paths; pagination on list endpoints; Redis caching for hot analytics queries (Week 8). |
| **Testability** | Automated backend unit/integration tests (Pytest), frontend component tests (Vitest), and E2E flows (Playwright). |
| **Portability** | Reproducible local setup via Docker Compose and `.env.example`. |
