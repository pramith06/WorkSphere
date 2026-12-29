import { zodResolver } from "@hookform/resolvers/zod";
import { Trash2, UserPlus } from "lucide-react";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  Modal,
  Select,
} from "../../components/ui";
import {
  useAddProjectMemberMutation,
  useOrganizationMembersQuery,
  useProjectMembersQuery,
  useRemoveProjectMemberMutation,
} from "../../hooks/useWorkspaceApi";
import type { ProjectMemberRole } from "../../types/api";
import { formatDate } from "../../utils/date";

const addProjectMemberSchema = z.object({
  userId: z.string().min(1, "Please select an organization member."),
  role: z.enum(["manager", "contributor", "viewer"]),
});

type AddProjectMemberValues = z.infer<typeof addProjectMemberSchema>;

interface ProjectMembersPanelProps {
  projectId: string;
  organizationId: string;
  canManage: boolean;
}

const ROLE_TONES: Record<ProjectMemberRole, "indigo" | "sky" | "neutral"> = {
  manager: "indigo",
  contributor: "sky",
  viewer: "neutral",
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "WS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function ProjectMembersPanel({
  projectId,
  organizationId,
  canManage,
}: ProjectMembersPanelProps) {
  const [modalOpen, setModalOpen] = useState(false);

  const projectMembersQuery = useProjectMembersQuery(projectId);
  const orgMembersQuery = useOrganizationMembersQuery(organizationId);
  const addMutation = useAddProjectMemberMutation(projectId);
  const removeMutation = useRemoveProjectMemberMutation(projectId);

  const projectMembers = projectMembersQuery.data ?? [];
  const orgMembers = orgMembersQuery.data ?? [];

  const availableOrgMembers = useMemo(() => {
    const existingIds = new Set(projectMembers.map((m) => m.user_id));
    return orgMembers.filter((m) => !existingIds.has(m.user_id));
  }, [orgMembers, projectMembers]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AddProjectMemberValues>({
    resolver: zodResolver(addProjectMemberSchema),
    defaultValues: {
      userId: availableOrgMembers[0]?.user_id ?? "",
      role: "contributor",
    },
  });

  const onSubmit = async (values: AddProjectMemberValues) => {
    await addMutation.mutateAsync({
      user_id: values.userId,
      role: values.role,
    });
    setModalOpen(false);
  };

  if (projectMembersQuery.isLoading) {
    return <LoadingState message="Loading project members..." />;
  }

  if (projectMembersQuery.isError) {
    return (
      <ErrorState
        title="Unable to load project members"
        message={
          projectMembersQuery.error instanceof Error
            ? projectMembersQuery.error.message
            : "Failed to load project members."
        }
        onRetry={() => void projectMembersQuery.refetch()}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Project Members ({projectMembers.length})
          </h3>
          <p className="text-xs text-slate-500">
            Organization members assigned to this project with project-level roles.
          </p>
        </div>

        {canManage ? (
          <Button
            size="sm"
            leftIcon={<UserPlus className="h-4 w-4" />}
            onClick={() => {
              addMutation.reset();
              reset({
                userId: availableOrgMembers[0]?.user_id ?? "",
                role: "contributor",
              });
              setModalOpen(true);
            }}
          >
            Add Project Member
          </Button>
        ) : null}
      </div>

      {removeMutation.isError ? (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
        >
          {removeMutation.error instanceof Error
            ? removeMutation.error.message
            : "Could not remove project member."}
        </div>
      ) : null}

      {projectMembers.length === 0 ? (
        <EmptyState
          title="No project members assigned"
          description="Add organization members to grant project access and assign tasks."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Member</th>
                <th className="px-4 py-3">Project Role</th>
                <th className="px-4 py-3">Added</th>
                {canManage ? (
                  <th className="px-4 py-3 text-right">Actions</th>
                ) : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {projectMembers.map((member) => (
                <tr key={member.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar
                        name={member.user.full_name}
                        initials={getInitials(member.user.full_name)}
                        size="sm"
                      />
                      <div>
                        <p className="font-medium text-slate-900">
                          {member.user.full_name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {member.user.email}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={ROLE_TONES[member.role]}>
                      <span className="capitalize">{member.role}</span>
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {formatDate(member.created_at)}
                  </td>
                  {canManage ? (
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        aria-label={`Remove ${member.user.full_name} from project`}
                        disabled={removeMutation.isPending}
                        onClick={() => removeMutation.mutate(member.user_id)}
                        className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Project Member"
        description="Only active members of this organization can join the project."
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          {addMutation.isError ? (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
            >
              {addMutation.error instanceof Error
                ? addMutation.error.message
                : "Could not add project member."}
            </div>
          ) : null}

          {availableOrgMembers.length === 0 ? (
            <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              All active members of this organization are already in the project. Add more users in Organization Members first.
            </p>
          ) : (
            <Select
              label="Organization Member"
              error={errors.userId?.message}
              options={[
                { value: "", label: "Select a member..." },
                ...availableOrgMembers.map((m) => ({
                  value: m.user_id,
                  label: `${m.user.full_name} (${m.user.email})`,
                })),
              ]}
              {...register("userId")}
            />
          )}

          <Select
            label="Project Role"
            error={errors.role?.message}
            options={[
              { value: "contributor", label: "Contributor (Create & update tasks)" },
              { value: "manager", label: "Manager (Manage project & members)" },
              { value: "viewer", label: "Viewer (Read-only)" },
            ]}
            {...register("role")}
          />

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={addMutation.isPending}
              disabled={availableOrgMembers.length === 0}
            >
              Add to Project
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
