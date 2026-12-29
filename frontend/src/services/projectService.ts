import type {
  AddProjectMemberPayload,
  CreateProjectPayload,
  PaginatedResponse,
  ProjectApi,
  ProjectMemberApi,
  ProjectStatus,
  UpdateProjectPayload,
} from "../types/api";
import {
  apiDelete,
  apiGet,
  apiPatch,
  apiPost,
  buildQueryString,
} from "./apiClient";

export interface ListProjectsParams {
  page?: number;
  page_size?: number;
  limit?: number;
  organization_id?: string;
  status?: ProjectStatus;
  search?: string;
}

export async function listProjects(
  params?: ListProjectsParams,
  signal?: AbortSignal
): Promise<PaginatedResponse<ProjectApi>> {
  const qs = buildQueryString({
    page: params?.page,
    page_size: params?.page_size ?? params?.limit,
    organization_id: params?.organization_id,
    status: params?.status,
    search: params?.search,
  });
  return apiGet<PaginatedResponse<ProjectApi>>(`/projects${qs}`, signal);
}

export async function getProject(
  projectId: string,
  signal?: AbortSignal
): Promise<ProjectApi> {
  return apiGet<ProjectApi>(`/projects/${projectId}`, signal);
}

export async function createProject(
  payload: CreateProjectPayload
): Promise<ProjectApi> {
  return apiPost<ProjectApi, CreateProjectPayload>("/projects", payload);
}

export async function updateProject(
  projectId: string,
  payload: UpdateProjectPayload
): Promise<ProjectApi> {
  return apiPatch<ProjectApi, UpdateProjectPayload>(
    `/projects/${projectId}`,
    payload
  );
}

export async function deleteProject(projectId: string): Promise<void> {
  return apiDelete(`/projects/${projectId}`);
}

export async function listProjectMembers(
  projectId: string,
  signal?: AbortSignal
): Promise<ProjectMemberApi[]> {
  return apiGet<ProjectMemberApi[]>(`/projects/${projectId}/members`, signal);
}

export async function addProjectMember(
  projectId: string,
  payload: AddProjectMemberPayload
): Promise<ProjectMemberApi> {
  return apiPost<ProjectMemberApi, AddProjectMemberPayload>(
    `/projects/${projectId}/members`,
    payload
  );
}

export async function removeProjectMember(
  projectId: string,
  userId: string
): Promise<void> {
  return apiDelete(`/projects/${projectId}/members/${userId}`);
}
