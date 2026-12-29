# WorkSphere — User Roles & Authorization Matrix

WorkSphere enforces hierarchical, tenant-scoped Role-Based Access Control (RBAC). A user's permissions in one organization never leak into another organization.

## 1. Role Hierarchy

### Organization-Level Roles (`memberships.role`)
1. **`owner`**: Full control over the organization, billing/lifecycle, role assignments, teams, projects, and tasks. At least one active owner must exist per organization.
2. **`admin`**: Manages day-to-day operations—can invite/manage `member` accounts, create/manage teams and projects, and view organization-wide analytics. Cannot delete the organization or demote an `owner`.
3. **`member`**: Standard organization participant. Can view organizations/teams they belong to, participate in assigned projects, create/update tasks, comment, and use AI assistants on accessible projects.

### Team-Level Roles (`team_members.role`)
- **`lead`**: Can manage team membership and coordinate projects linked to the team.
- **`member`**: Standard member of the team.

### Project-Level Roles (`project_members.role`)
- **`manager`**: Can edit project settings, add/remove project contributors, and manage all tasks within the project.
- **`contributor`**: Can create, edit, and transition tasks and post comments in the project.
- **`viewer`**: Read-only access to project tasks, comments, and reports.

---

## 2. Permission Matrix (Organization Scope)

| Capability | Owner | Admin | Member |
| --- | :---: | :---: | :---: |
| Update/delete organization | Yes | No | No |
| Promote/demote `admin` or `owner` | Yes | No | No |
| Invite or remove `member` | Yes | Yes | No |
| Create/edit/delete teams | Yes | Yes | No |
| Create projects | Yes | Yes | Configurable (No by default) |
| Edit/archive any org project | Yes | Yes | Project `manager` only |
| Create/update tasks in accessible projects | Yes | Yes | Yes (if `manager`/`contributor`) |
| Comment on accessible tasks | Yes | Yes | Yes (if `manager`/`contributor`) |
| View org-wide analytics | Yes | Yes | Project-scoped only |
| Trigger & review AI suggestions | Yes | Yes | Yes (on accessible projects) |

## 3. Multi-Tenancy Enforcement Rule

Every protected endpoint in Week 4+ resolves authorization in two steps:
1. **Authentication:** Verify the JWT access token and load the active `User`.
2. **Tenant Authorization:** Verify that a `Membership` (`status = 'active'`) exists for `(user.id, organization_id)` and check whether `membership.role` (and, where applicable, `project_members.role`) satisfies the route's policy.

Client-supplied `user_id` or `organization_id` fields are never trusted without server-side membership validation.
