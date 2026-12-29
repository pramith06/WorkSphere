import type {
  CreateTaskPayload,
  PaginatedResponse,
  SortOrder,
  TaskApi,
  TaskPriority,
  TaskSortField,
  TaskStatus,
  UpdateTaskPayload,
} from "../types/api";
import {
  apiDelete,
  apiGet,
  apiPatch,
  apiPost,
  buildQueryString,
} from "./apiClient";

export interface ListTasksParams {
  page?: number;
  page_size?: number;
  limit?: number;
  project_id?: string;
  organization_id?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  assignee_id?: string;
  assigned_to_me?: boolean;
  due_date?: string;
  search?: string;
  sort_by?: TaskSortField;
  sort_order?: SortOrder;
}

export async function listTasks(
  params?: ListTasksParams,
  signal?: AbortSignal
): Promise<PaginatedResponse<TaskApi>> {
  const qs = buildQueryString({
    page: params?.page,
    page_size: params?.page_size ?? params?.limit,
    project_id: params?.project_id,
    organization_id: params?.organization_id,
    status: params?.status,
    priority: params?.priority,
    assignee_id: params?.assignee_id,
    assigned_to_me: params?.assigned_to_me,
    due_date: params?.due_date,
    search: params?.search,
    sort_by: params?.sort_by,
    sort_order: params?.sort_order,
  });
  return apiGet<PaginatedResponse<TaskApi>>(`/tasks${qs}`, signal);
}

export async function listProjectTasks(
  projectId: string,
  params?: Omit<ListTasksParams, "project_id" | "organization_id" | "assigned_to_me">,
  signal?: AbortSignal
): Promise<PaginatedResponse<TaskApi>> {
  const qs = buildQueryString({
    page: params?.page,
    page_size: params?.page_size ?? params?.limit,
    status: params?.status,
    priority: params?.priority,
    assignee_id: params?.assignee_id,
    due_date: params?.due_date,
    search: params?.search,
    sort_by: params?.sort_by,
    sort_order: params?.sort_order,
  });
  return apiGet<PaginatedResponse<TaskApi>>(
    `/projects/${projectId}/tasks${qs}`,
    signal
  );
}

export async function getTask(
  taskId: string,
  signal?: AbortSignal
): Promise<TaskApi> {
  return apiGet<TaskApi>(`/tasks/${taskId}`, signal);
}

export async function createTask(payload: CreateTaskPayload): Promise<TaskApi> {
  return apiPost<TaskApi, CreateTaskPayload>("/tasks", payload);
}

export async function createProjectTask(
  projectId: string,
  payload: Omit<CreateTaskPayload, "project_id" | "organization_id">
): Promise<TaskApi> {
  return apiPost<
    TaskApi,
    Omit<CreateTaskPayload, "project_id" | "organization_id">
  >(`/projects/${projectId}/tasks`, payload);
}

export async function updateTask(
  taskId: string,
  payload: UpdateTaskPayload
): Promise<TaskApi> {
  return apiPatch<TaskApi, UpdateTaskPayload>(`/tasks/${taskId}`, payload);
}

export async function deleteTask(taskId: string): Promise<void> {
  return apiDelete(`/tasks/${taskId}`);
}
