# WorkSphere — Database Design

## 1. Design Principles

- **UUID Primary Keys:** Every table uses a `UUID` primary key generated via PostgreSQL `gen_random_uuid()` (built-in since PostgreSQL 13, no external extension required) to avoid sequential ID enumeration across tenants.
- **Timezone-Aware Timestamps:** All timestamps use `TIMESTAMPTZ` (UTC in PostgreSQL) with server defaults (`NOW()`).
- **Multi-Tenant Isolation:** Top-level and high-volume tenant entities (`memberships`, `teams`, `projects`, `tasks`, `comments`, `activity_logs`, `notifications`, `ai_runs`) carry `organization_id` with foreign keys to `organizations(id)` and indexed lookups. Pure join tables (`team_members`, `project_members`) derive their tenant boundary through their parent (`teams` and `projects`) to avoid redundant data duplication.
- **Relational Integrity & Constraints:** Explicit `NOT NULL`, `UNIQUE`, `CHECK`, and `FOREIGN KEY` constraints (`CASCADE`, `SET NULL`, or `RESTRICT` depending on lifecycle semantics) protect consistency at the database level.
- **Extensibility:** JSONB columns on `activity_logs.metadata` and `ai_runs.input_payload` / `output_payload` allow structured event and AI payloads to evolve without breaking table structure.

---

## 2. Core Entities

### 1. `users`
Stores user accounts and authentication credentials (credentials populated in Week 4).
- **PK:** `id` (`UUID`)
- **Unique:** `email`
- **Indexes:** `ix_users_is_active`

### 2. `organizations`
Tenant root entity representing a company or workspace.
- **PK:** `id` (`UUID`)
- **FK:** `owner_id -> users.id` (`ON DELETE RESTRICT` so an organization cannot become orphaned)
- **Unique:** `slug`
- **Indexes:** `ix_organizations_owner_id`

### 3. `memberships`
Associates users with organizations and defines organization-level RBAC roles.
- **PK:** `id` (`UUID`)
- **FKs:** `organization_id -> organizations.id` (`CASCADE`), `user_id -> users.id` (`CASCADE`), `invited_by -> users.id` (`SET NULL`)
- **Unique:** `(organization_id, user_id)`
- **Checks:** `role IN ('owner', 'admin', 'member')`, `status IN ('invited', 'active', 'suspended')`
- **Indexes:** `ix_memberships_organization_id`, `ix_memberships_user_id`, `ix_memberships_org_role`

### 4. `teams`
Logical sub-groups inside an organization (e.g., Backend, Design, QA).
- **PK:** `id` (`UUID`)
- **FKs:** `organization_id -> organizations.id` (`CASCADE`), `created_by -> users.id` (`SET NULL`)
- **Unique:** `(organization_id, name)`
- **Indexes:** `ix_teams_organization_id`

### 5. `team_members`
Many-to-many association between `teams` and `users`.
- **PK:** `id` (`UUID`)
- **FKs:** `team_id -> teams.id` (`CASCADE`), `user_id -> users.id` (`CASCADE`)
- **Unique:** `(team_id, user_id)`
- **Checks:** `role IN ('lead', 'member')`
- **Indexes:** `ix_team_members_team_id`, `ix_team_members_user_id`

### 6. `projects`
Core work containers scoped to an organization and optionally linked to a team.
- **PK:** `id` (`UUID`)
- **FKs:** `organization_id -> organizations.id` (`CASCADE`), `team_id -> teams.id` (`SET NULL`), `created_by -> users.id` (`SET NULL`)
- **Unique:** `(organization_id, key)`
- **Checks:**
  - `status IN ('planned', 'active', 'on_hold', 'completed', 'archived')`
  - `end_date IS NULL OR start_date IS NULL OR end_date >= start_date`
- **Indexes:** `ix_projects_organization_id`, `ix_projects_team_id`, `ix_projects_org_status`

### 7. `project_members`
Many-to-many association defining which users can access/manage a project.
- **PK:** `id` (`UUID`)
- **FKs:** `project_id -> projects.id` (`CASCADE`), `user_id -> users.id` (`CASCADE`)
- **Unique:** `(project_id, user_id)`
- **Checks:** `role IN ('manager', 'contributor', 'viewer')`
- **Indexes:** `ix_project_members_project_id`, `ix_project_members_user_id`

### 8. `tasks`
Work items and subtasks inside projects, supporting Kanban ordering and deadlines.
- **PK:** `id` (`UUID`)
- **FKs:** `organization_id -> organizations.id` (`CASCADE`), `project_id -> projects.id` (`CASCADE`), `parent_task_id -> tasks.id` (`CASCADE`), `assignee_id -> users.id` (`SET NULL`), `reporter_id -> users.id` (`SET NULL`)
- **Checks:**
  - `status IN ('todo', 'in_progress', 'in_review', 'completed')`
  - `priority IN ('low', 'medium', 'high', 'urgent')`
  - `position >= 0`
- **Indexes:** `ix_tasks_organization_id`, `ix_tasks_project_status`, `ix_tasks_assignee_id`, `ix_tasks_due_date`, `ix_tasks_parent_task_id`

### 9. `comments`
Task-level discussion threads.
- **PK:** `id` (`UUID`)
- **FKs:** `organization_id -> organizations.id` (`CASCADE`), `task_id -> tasks.id` (`CASCADE`), `author_id -> users.id` (`CASCADE`)
- **Indexes:** `ix_comments_organization_id`, `ix_comments_task_created_at`, `ix_comments_author_id`

### 10. `activity_logs`
Immutable audit trail of organization, project, and task events.
- **PK:** `id` (`UUID`)
- **FKs:** `organization_id -> organizations.id` (`CASCADE`), `project_id -> projects.id` (`CASCADE`), `task_id -> tasks.id` (`CASCADE`), `actor_id -> users.id` (`SET NULL`)
- **Indexes:** `ix_activity_logs_org_created_at`, `ix_activity_logs_project_id`, `ix_activity_logs_task_id`, `ix_activity_logs_actor_id`

### 11. `notifications`
User-targeted real-time and unread inbox notifications.
- **PK:** `id` (`UUID`)
- **FKs:** `organization_id -> organizations.id` (`CASCADE`), `recipient_id -> users.id` (`CASCADE`), `actor_id -> users.id` (`SET NULL`)
- **Indexes:** `ix_notifications_organization_id`, `ix_notifications_recipient_unread`, `ix_notifications_recipient_created_at`

### 12. `ai_runs`
Audit and review log for every AI invocation (`task_generator`, `project_assistant`, `discussion_summarizer`, `priority_suggestion`, `report_generator`).
- **PK:** `id` (`UUID`)
- **FKs:** `organization_id -> organizations.id` (`CASCADE`), `project_id -> projects.id` (`SET NULL`), `task_id -> tasks.id` (`SET NULL`), `requested_by -> users.id` (`SET NULL`), `reviewed_by -> users.id` (`SET NULL`)
- **Checks:**
  - `feature_type IN ('task_generator', 'project_assistant', 'discussion_summarizer', 'priority_suggestion', 'report_generator')`
  - `status IN ('pending', 'completed', 'failed', 'applied', 'discarded')`
  - `tokens_used IS NULL OR tokens_used >= 0`
  - `latency_ms IS NULL OR latency_ms >= 0`
- **Indexes:** `ix_ai_runs_organization_id`, `ix_ai_runs_project_id`, `ix_ai_runs_requested_by`, `ix_ai_runs_feature_status`

---

## 3. Schema Management Strategy

- `database/schema.sql` serves as the canonical SQL reference script for all 12 tables, constraints, and indexes.
- `backend/alembic/` manages incremental schema migrations from `app/models/` so future changes (e.g., refresh token revocation tables in Week 4) are tracked cleanly via versioned migrations.
