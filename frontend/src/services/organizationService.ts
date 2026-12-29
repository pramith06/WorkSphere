import type {
  AddMemberPayload,
  CreateOrganizationPayload,
  MembershipApi,
  OrganizationApi,
  PaginatedResponse,
  UpdateMemberRolePayload,
  UpdateOrganizationPayload,
} from "../types/api";
import {
  apiDelete,
  apiGet,
  apiPatch,
  apiPost,
  buildQueryString,
} from "./apiClient";

export interface ListOrganizationsParams {
  limit?: number;
  offset?: number;
  search?: string;
}

export async function listOrganizations(
  params?: ListOrganizationsParams,
  signal?: AbortSignal
): Promise<PaginatedResponse<OrganizationApi>> {
  const qs = buildQueryString({
    limit: params?.limit,
    offset: params?.offset,
    search: params?.search,
  });
  return apiGet<PaginatedResponse<OrganizationApi>>(
    `/organizations${qs}`,
    signal
  );
}

export async function getOrganization(
  organizationId: string,
  signal?: AbortSignal
): Promise<OrganizationApi> {
  return apiGet<OrganizationApi>(`/organizations/${organizationId}`, signal);
}

export async function createOrganization(
  payload: CreateOrganizationPayload
): Promise<OrganizationApi> {
  return apiPost<OrganizationApi, CreateOrganizationPayload>(
    "/organizations",
    payload
  );
}

export async function updateOrganization(
  organizationId: string,
  payload: UpdateOrganizationPayload
): Promise<OrganizationApi> {
  return apiPatch<OrganizationApi, UpdateOrganizationPayload>(
    `/organizations/${organizationId}`,
    payload
  );
}

export async function listOrganizationMembers(
  organizationId: string,
  signal?: AbortSignal
): Promise<MembershipApi[]> {
  return apiGet<MembershipApi[]>(
    `/organizations/${organizationId}/members`,
    signal
  );
}

export async function addOrganizationMember(
  organizationId: string,
  payload: AddMemberPayload
): Promise<MembershipApi> {
  return apiPost<MembershipApi, AddMemberPayload>(
    `/organizations/${organizationId}/members`,
    payload
  );
}

export async function updateOrganizationMemberRole(
  organizationId: string,
  userId: string,
  payload: UpdateMemberRolePayload
): Promise<MembershipApi> {
  return apiPatch<MembershipApi, UpdateMemberRolePayload>(
    `/organizations/${organizationId}/members/${userId}`,
    payload
  );
}

export async function removeOrganizationMember(
  organizationId: string,
  userId: string
): Promise<void> {
  return apiDelete(`/organizations/${organizationId}/members/${userId}`);
}
