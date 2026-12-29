import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../context/AuthContext";
import {
  addOrganizationMember,
  createOrganization,
  getOrganization,
  listOrganizationMembers,
  listOrganizations,
  removeOrganizationMember,
  updateOrganizationMemberRole,
  type ListOrganizationsParams,
} from "../services/organizationService";
import {
  addProjectMember,
  createProject,
  deleteProject,
  getProject,
  listProjectMembers,
  listProjects,
  removeProjectMember,
  updateProject,
  type ListProjectsParams,
} from "../services/projectService";
import {
  createProjectTask,
  createTask,
  deleteTask,
  listProjectTasks,
  listTasks,
  updateTask,
  type ListTasksParams,
} from "../services/taskService";
import type {
  AddMemberPayload,
  AddProjectMemberPayload,
  CreateOrganizationPayload,
  CreateProjectPayload,
  CreateTaskPayload,
  OrganizationRole,
  UpdateProjectPayload,
  UpdateTaskPayload,
} from "../types/api";

export const queryKeys = {
  organizations: (params?: ListOrganizationsParams) =>
    ["organizations", params ?? {}] as const,
  organization: (orgId: string) => ["organizations", "detail", orgId] as const,
  organizationMembers: (orgId: string) =>
    ["organizations", orgId, "members"] as const,
  projects: (params?: ListProjectsParams) =>
    ["projects", params ?? {}] as const,
  project: (projectId: string) => ["projects", "detail", projectId] as const,
  projectMembers: (projectId: string) =>
    ["projects", projectId, "members"] as const,
  projectTasks: (
    projectId: string,
    params?: Omit<
      ListTasksParams,
      "project_id" | "organization_id" | "assigned_to_me"
    >
  ) => ["projects", projectId, "tasks", params ?? {}] as const,
  tasks: (params?: ListTasksParams) => ["tasks", params ?? {}] as const,
};

export function useOrganizationsQuery(params?: ListOrganizationsParams) {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: queryKeys.organizations(params),
    queryFn: ({ signal }) => listOrganizations(params, signal),
    enabled: isAuthenticated,
    retry: 1,
  });
}

export function useOrganizationQuery(organizationId: string | undefined) {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: queryKeys.organization(organizationId ?? ""),
    queryFn: ({ signal }) => getOrganization(organizationId!, signal),
    enabled: isAuthenticated && Boolean(organizationId),
    retry: 1,
  });
}

export function useCreateOrganizationMutation() {
  const queryClient = useQueryClient();
  const { refreshUser } = useAuth();
  return useMutation({
    mutationFn: (payload: CreateOrganizationPayload) =>
      createOrganization(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["organizations"] });
      void refreshUser();
    },
  });
}

export function useOrganizationMembersQuery(organizationId: string | undefined) {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: queryKeys.organizationMembers(organizationId ?? ""),
    queryFn: ({ signal }) => listOrganizationMembers(organizationId!, signal),
    enabled: isAuthenticated && Boolean(organizationId),
    retry: 1,
  });
}

export function useAddOrganizationMemberMutation(organizationId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: AddMemberPayload) =>
      addOrganizationMember(organizationId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.organizationMembers(organizationId),
      });
    },
  });
}

export function useUpdateOrganizationMemberRoleMutation(
  organizationId: string
) {
  const queryClient = useQueryClient();
  const { refreshUser } = useAuth();
  return useMutation({
    mutationFn: ({
      userId,
      role,
    }: {
      userId: string;
      role: OrganizationRole;
    }) => updateOrganizationMemberRole(organizationId, userId, { role }),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.organizationMembers(organizationId),
      });
      void refreshUser();
    },
  });
}

export function useRemoveOrganizationMemberMutation(organizationId: string) {
  const queryClient = useQueryClient();
  const { refreshUser } = useAuth();
  return useMutation({
    mutationFn: (userId: string) =>
      removeOrganizationMember(organizationId, userId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.organizationMembers(organizationId),
      });
      void refreshUser();
    },
  });
}

export function useProjectsQuery(params?: ListProjectsParams) {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: queryKeys.projects(params),
    queryFn: ({ signal }) => listProjects(params, signal),
    enabled: isAuthenticated,
    retry: 1,
  });
}

export function useProjectQuery(projectId: string | undefined) {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: queryKeys.project(projectId ?? ""),
    queryFn: ({ signal }) => getProject(projectId!, signal),
    enabled: isAuthenticated && Boolean(projectId),
    retry: 1,
  });
}

export function useCreateProjectMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateProjectPayload) => createProject(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });
}

export function useUpdateProjectMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      projectId,
      payload,
    }: {
      projectId: string;
      payload: UpdateProjectPayload;
    }) => updateProject(projectId, payload),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      queryClient.setQueryData(queryKeys.project(updated.id), updated);
    },
  });
}

export function useDeleteProjectMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (projectId: string) => deleteProject(projectId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}

export function useProjectMembersQuery(projectId: string | undefined) {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: queryKeys.projectMembers(projectId ?? ""),
    queryFn: ({ signal }) => listProjectMembers(projectId!, signal),
    enabled: isAuthenticated && Boolean(projectId),
    retry: 1,
  });
}

export function useAddProjectMemberMutation(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: AddProjectMemberPayload) =>
      addProjectMember(projectId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.projectMembers(projectId),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.project(projectId),
      });
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });
}

export function useRemoveProjectMemberMutation(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => removeProjectMember(projectId, userId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.projectMembers(projectId),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.project(projectId),
      });
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });
}

export function useProjectTasksQuery(
  projectId: string | undefined,
  params?: Omit<
    ListTasksParams,
    "project_id" | "organization_id" | "assigned_to_me"
  >
) {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: queryKeys.projectTasks(projectId ?? "", params),
    queryFn: ({ signal }) => listProjectTasks(projectId!, params, signal),
    enabled: isAuthenticated && Boolean(projectId),
    retry: 1,
  });
}

export function useCreateProjectTaskMutation(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (
      payload: Omit<CreateTaskPayload, "project_id" | "organization_id">
    ) => createProjectTask(projectId, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
      void queryClient.invalidateQueries({
        queryKey: ["projects", projectId, "tasks"],
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.project(projectId),
      });
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });
}

export function useTasksQuery(params?: ListTasksParams) {
  const { isAuthenticated } = useAuth();
  return useQuery({
    queryKey: queryKeys.tasks(params),
    queryFn: ({ signal }) => listTasks(params, signal),
    enabled: isAuthenticated,
    retry: 1,
  });
}

export function useCreateTaskMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateTaskPayload) => createTask(payload),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
      void queryClient.invalidateQueries({
        queryKey: ["projects", created.project_id, "tasks"],
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.project(created.project_id),
      });
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });
}

export function useUpdateTaskMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      taskId,
      payload,
    }: {
      taskId: string;
      payload: UpdateTaskPayload;
    }) => updateTask(taskId, payload),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
      void queryClient.invalidateQueries({
        queryKey: ["projects", updated.project_id, "tasks"],
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.project(updated.project_id),
      });
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });
}

export function useDeleteTaskMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (taskId: string) => deleteTask(taskId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
      void queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });
}
