export type OrganizationRole = "owner" | "admin" | "member";

export type ProjectStatus =
  | "planned"
  | "active"
  | "on_hold"
  | "completed"
  | "archived";

export type ProjectMemberRole = "manager" | "contributor" | "viewer";

export type TaskStatus = "todo" | "in_progress" | "in_review" | "completed";

export type TaskPriority = "low" | "medium" | "high" | "urgent";

export type TaskSortField = "created_at" | "due_date" | "priority" | "position";

export type SortOrder = "asc" | "desc";

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  limit: number;
  offset: number;
}

export interface UserMembershipSummary {
  organization_id: string;
  organization_name: string;
  organization_slug: string;
  role: OrganizationRole;
  status: string;
}

export interface UserApi {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
  is_active: boolean;
  is_verified: boolean;
  last_login_at: string | null;
  created_at: string;
}

export interface CurrentUserApi extends UserApi {
  memberships: UserMembershipSummary[];
}

export interface AuthResponseApi {
  access_token: string;
  token_type: "bearer";
  expires_in: number;
  user: CurrentUserApi;
}

export interface RegisterPayload {
  full_name: string;
  email: string;
  password: string;
  confirm_password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface MemberUserSummary {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
}

export interface MembershipApi {
  id: string;
  organization_id: string;
  user_id: string;
  role: OrganizationRole;
  status: string;
  joined_at: string | null;
  created_at: string;
  user: MemberUserSummary;
}

export interface AddMemberPayload {
  email: string;
  role: OrganizationRole;
}

export interface UpdateMemberRolePayload {
  role: OrganizationRole;
}

export interface ProjectMemberApi {
  id: string;
  project_id: string;
  user_id: string;
  role: ProjectMemberRole;
  created_at: string;
  user: MemberUserSummary;
}

export interface AddProjectMemberPayload {
  user_id: string;
  role: ProjectMemberRole;
}

export interface OrganizationApi {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  owner_id: string;
  current_user_role: OrganizationRole | null;
  created_at: string;
  updated_at: string;
}

export interface CreateOrganizationPayload {
  name: string;
  slug?: string;
  description?: string | null;
}

export interface UpdateOrganizationPayload {
  name?: string;
  slug?: string;
  description?: string | null;
}

export interface ProjectApi {
  id: string;
  organization_id: string;
  team_id: string | null;
  name: string;
  key: string;
  description: string | null;
  status: ProjectStatus;
  start_date: string | null;
  end_date: string | null;
  created_by: string | null;
  owner: MemberUserSummary | null;
  created_at: string;
  updated_at: string;
  task_count: number;
  completed_task_count: number;
  progress: number;
  member_count: number;
  members: MemberUserSummary[];
}

export interface CreateProjectPayload {
  organization_id: string;
  team_id?: string | null;
  name: string;
  key: string;
  description?: string | null;
  status?: ProjectStatus;
  start_date?: string | null;
  end_date?: string | null;
}

export interface UpdateProjectPayload {
  team_id?: string | null;
  name?: string;
  key?: string;
  description?: string | null;
  status?: ProjectStatus;
  start_date?: string | null;
  end_date?: string | null;
}

export interface TaskApi {
  id: string;
  organization_id: string;
  project_id: string;
  project_name: string | null;
  project_key: string | null;
  parent_task_id: string | null;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  assignee_id: string | null;
  assignee: MemberUserSummary | null;
  reporter_id: string | null;
  creator: MemberUserSummary | null;
  position: number;
  due_date: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateTaskPayload {
  project_id: string;
  organization_id?: string | null;
  parent_task_id?: string | null;
  title: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  assignee_id?: string | null;
  position?: number;
  due_date?: string | null;
}

export interface UpdateTaskPayload {
  parent_task_id?: string | null;
  title?: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: TaskPriority;
  assignee_id?: string | null;
  reporter_id?: string | null;
  position?: number;
  due_date?: string | null;
}
