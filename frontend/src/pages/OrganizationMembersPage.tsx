import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, Shield, Trash2, UserPlus } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useParams } from "react-router-dom";
import { z } from "zod";
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  Modal,
  PageHeader,
  Select,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import {
  useAddOrganizationMemberMutation,
  useOrganizationMembersQuery,
  useOrganizationQuery,
  useRemoveOrganizationMemberMutation,
  useUpdateOrganizationMemberRoleMutation,
} from "../hooks/useWorkspaceApi";
import { ApiError } from "../services/apiClient";
import type { OrganizationRole } from "../types/api";
import { formatDate } from "../utils/date";
import { AccessDeniedPage } from "./AccessDeniedPage";

const addMemberSchema = z.object({
  email: z.string().trim().email("Enter a valid registered user email."),
  role: z.enum(["owner", "admin", "member"]),
});

type AddMemberFormValues = z.infer<typeof addMemberSchema>;

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "WS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const ROLE_BADGE_TONE: Record<OrganizationRole, "indigo" | "sky" | "neutral"> = {
  owner: "indigo",
  admin: "sky",
  member: "neutral",
};

export function OrganizationMembersPage() {
  const { organizationId = "" } = useParams<{ organizationId: string }>();
  const { user, getRoleForOrganization } = useAuth();
  const [addModalOpen, setAddModalOpen] = useState(false);

  const orgQuery = useOrganizationQuery(organizationId);
  const membersQuery = useOrganizationMembersQuery(organizationId);
  const addMemberMutation = useAddOrganizationMemberMutation(organizationId);
  const updateRoleMutation =
    useUpdateOrganizationMemberRoleMutation(organizationId);
  const removeMemberMutation =
    useRemoveOrganizationMemberMutation(organizationId);

  const callerRole =
    orgQuery.data?.current_user_role ?? getRoleForOrganization(organizationId);
  const isOwner = callerRole === "owner";
  const isAdmin = callerRole === "admin";
  const canManage = isOwner || isAdmin;

  const members = membersQuery.data ?? [];
  const activeOwnerCount = members.filter(
    (m) => m.role === "owner" && m.status === "active"
  ).length;

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AddMemberFormValues>({
    resolver: zodResolver(addMemberSchema),
    defaultValues: { email: "", role: "member" },
  });

  const onAddSubmit = async (values: AddMemberFormValues) => {
    await addMemberMutation.mutateAsync(values);
    reset({ email: "", role: "member" });
    setAddModalOpen(false);
  };

  if (orgQuery.isLoading || membersQuery.isLoading) {
    return (
      <LoadingState message="Loading organization members and permissions..." />
    );
  }

  const queryError = orgQuery.error ?? membersQuery.error;
  if (queryError) {
    if (queryError instanceof ApiError && queryError.status === 403) {
      return (
        <AccessDeniedPage message="You are not an active member of this organization." />
      );
    }
    return (
      <ErrorState
        title="Unable to load organization members"
        message={
          queryError instanceof Error
            ? queryError.message
            : "Failed to load members."
        }
        onRetry={() => {
          void orgQuery.refetch();
          void membersQuery.refetch();
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${orgQuery.data?.name ?? "Organization"} · Members`}
        description="Manage organization members and role-based access control (Owner, Admin, Member)."
        breadcrumbs={[
          { label: "Projects", to: "/projects" },
          { label: orgQuery.data?.name ?? "Organization" },
          { label: "Members" },
        ]}
        actions={
          <>
            <Link to="/projects">
              <Button
                variant="secondary"
                leftIcon={<ArrowLeft className="h-4 w-4" />}
              >
                Back to Projects
              </Button>
            </Link>
            {canManage ? (
              <Button
                leftIcon={<UserPlus className="h-4 w-4" />}
                onClick={() => {
                  addMemberMutation.reset();
                  setAddModalOpen(true);
                }}
              >
                Add Member
              </Button>
            ) : null}
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 shadow-xs">
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-indigo-600" />
          <span>
            Your role in this organization:{" "}
            <strong className="capitalize text-slate-900">
              {callerRole ?? "member"}
            </strong>
          </span>
        </div>
        {!canManage ? (
          <span className="text-slate-500">
            Read-only view. Only Owners and Admins can manage membership.
          </span>
        ) : isAdmin ? (
          <span className="text-slate-500">
            Admins can add or remove standard Members, but cannot modify Admins or Owners.
          </span>
        ) : (
          <span className="text-slate-500">
            Owners can assign any role; the last active Owner cannot be demoted or removed.
          </span>
        )}
      </div>

      {updateRoleMutation.isError || removeMemberMutation.isError ? (
        <div
          role="alert"
          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700"
        >
          {(updateRoleMutation.error ?? removeMemberMutation.error) instanceof
          Error
            ? (
                (updateRoleMutation.error ??
                  removeMemberMutation.error) as Error
              ).message
            : "Membership action failed."}
        </div>
      ) : null}

      {members.length === 0 ? (
        <EmptyState
          title="No members found"
          description="Add a registered user to start collaborating in this organization."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th scope="col" className="px-4 py-3">
                    Member
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Role
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Joined
                  </th>
                  {canManage ? (
                    <th scope="col" className="px-4 py-3 text-right">
                      Actions
                    </th>
                  ) : null}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {members.map((member) => {
                  const isSelf = member.user_id === user?.id;
                  const isLastOwner =
                    member.role === "owner" && activeOwnerCount <= 1;
                  const canEditThisMember =
                    isOwner || (isAdmin && member.role === "member");
                  const canRemoveThisMember =
                    canEditThisMember && !isLastOwner;

                  return (
                    <tr
                      key={member.id}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <Avatar
                            name={member.user.full_name}
                            initials={getInitials(member.user.full_name)}
                            size="sm"
                          />
                          <div>
                            <p className="font-medium text-slate-900">
                              {member.user.full_name}{" "}
                              {isSelf ? (
                                <span className="text-xs font-normal text-indigo-600">
                                  (You)
                                </span>
                              ) : null}
                            </p>
                            <p className="text-xs text-slate-500">
                              {member.user.email}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        {isOwner && !isLastOwner ? (
                          <select
                            aria-label={`Role for ${member.user.full_name}`}
                            value={member.role}
                            disabled={updateRoleMutation.isPending}
                            onChange={(e) =>
                              updateRoleMutation.mutate({
                                userId: member.user_id,
                                role: e.target.value as OrganizationRole,
                              })
                            }
                            className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
                          >
                            <option value="owner">Owner</option>
                            <option value="admin">Admin</option>
                            <option value="member">Member</option>
                          </select>
                        ) : (
                          <Badge tone={ROLE_BADGE_TONE[member.role]}>
                            <span className="capitalize">{member.role}</span>
                          </Badge>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        <Badge tone="success">
                          <span className="capitalize">{member.status}</span>
                        </Badge>
                      </td>

                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        {formatDate(member.joined_at ?? member.created_at)}
                      </td>

                      {canManage ? (
                        <td className="px-4 py-3.5 text-right">
                          {canRemoveThisMember ? (
                            <button
                              type="button"
                              aria-label={`Remove ${member.user.full_name}`}
                              disabled={removeMemberMutation.isPending}
                              onClick={() =>
                                removeMemberMutation.mutate(member.user_id)
                              }
                              className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-400">
                              {isLastOwner ? "Last owner" : "Protected"}
                            </span>
                          )}
                        </td>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Add Organization Member"
        description="Add an already-registered WorkSphere user by email."
      >
        <form
          onSubmit={handleSubmit(onAddSubmit)}
          className="space-y-4"
          noValidate
        >
          {addMemberMutation.isError ? (
            <div
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
            >
              {addMemberMutation.error instanceof Error
                ? addMemberMutation.error.message
                : "Could not add member."}
            </div>
          ) : null}

          <Input
            type="email"
            label="User Email"
            placeholder="teammate@company.com"
            error={errors.email?.message}
            {...register("email")}
          />

          <Select
            label="Role"
            error={errors.role?.message}
            options={
              isOwner
                ? [
                    { value: "member", label: "Member" },
                    { value: "admin", label: "Admin" },
                    { value: "owner", label: "Owner" },
                  ]
                : [{ value: "member", label: "Member" }]
            }
            {...register("role")}
          />

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <Button variant="secondary" onClick={() => setAddModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={addMemberMutation.isPending}>
              Add Member
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
