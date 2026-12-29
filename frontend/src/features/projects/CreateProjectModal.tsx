import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button, Input, Modal, Select, Textarea } from "../../components/ui";
import { useWorkspace } from "../../context/WorkspaceDataContext";
import {
  useCreateProjectMutation,
  useOrganizationsQuery,
} from "../../hooks/useWorkspaceApi";
import { addDaysIso, getTodayIsoDate } from "../../utils/date";

const createProjectSchema = z
  .object({
    organizationId: z.string().min(1, "Please select an organization."),
    name: z
      .string()
      .trim()
      .min(2, "Project name must be at least 2 characters.")
      .max(200, "Project name must be 200 characters or fewer."),
    key: z
      .string()
      .trim()
      .min(2, "Project key must be 2–16 characters.")
      .max(16, "Project key must be 2–16 characters.")
      .regex(
        /^[A-Za-z0-9][A-Za-z0-9-]*$/,
        "Use letters, numbers, and hyphens (e.g., WSP-OPS)."
      ),
    description: z
      .string()
      .trim()
      .max(4000, "Description must be 4000 characters or fewer.")
      .optional(),
    status: z.enum(["planned", "active", "on_hold", "completed", "archived"]),
    startDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid start date."),
    endDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid end date."),
  })
  .refine((data) => data.endDate >= data.startDate, {
    message: "End date cannot be earlier than start date.",
    path: ["endDate"],
  });

type CreateProjectFormValues = z.infer<typeof createProjectSchema>;

interface CreateProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: (projectId: string) => void;
  onRequestCreateOrg?: () => void;
}

export function CreateProjectModal({
  isOpen,
  onClose,
  onCreated,
  onRequestCreateOrg,
}: CreateProjectModalProps) {
  const { addLocalActivity } = useWorkspace();
  const orgsQuery = useOrganizationsQuery({ limit: 50 });
  const createProjectMutation = useCreateProjectMutation();
  const allOrganizations = orgsQuery.data?.items ?? [];

  const manageableOrganizations = useMemo(
    () =>
      allOrganizations.filter(
        (org) =>
          org.current_user_role === "owner" || org.current_user_role === "admin"
      ),
    [allOrganizations]
  );

  const today = getTodayIsoDate();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateProjectFormValues>({
    resolver: zodResolver(createProjectSchema),
    defaultValues: {
      organizationId: manageableOrganizations[0]?.id ?? "",
      name: "",
      key: "",
      description: "",
      status: "active",
      startDate: today,
      endDate: addDaysIso(today, 14),
    },
  });

  useEffect(() => {
    if (isOpen) {
      createProjectMutation.reset();
      reset({
        organizationId: manageableOrganizations[0]?.id ?? "",
        name: "",
        key: "",
        description: "",
        status: "active",
        startDate: today,
        endDate: addDaysIso(today, 14),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, manageableOrganizations.length, reset, today]);

  const onSubmit = async (values: CreateProjectFormValues) => {
    const created = await createProjectMutation.mutateAsync({
      organization_id: values.organizationId,
      name: values.name,
      key: values.key.toUpperCase(),
      description: values.description || null,
      status: values.status,
      start_date: values.startDate,
      end_date: values.endDate,
    });
    addLocalActivity("created project", created.name, created.id);
    onClose();
    onCreated?.(created.id);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create Project"
      description="Persists to PostgreSQL via POST /api/v1/projects (requires Owner or Admin role)."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {createProjectMutation.isError ? (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
          >
            {createProjectMutation.error instanceof Error
              ? createProjectMutation.error.message
              : "Failed to create project."}
          </div>
        ) : null}

        {manageableOrganizations.length === 0 ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            <p className="font-medium">
              {allOrganizations.length === 0
                ? "No organizations exist yet."
                : "Owner or Admin role required to create projects."}
            </p>
            <p className="mt-0.5">
              Create your own organization to become Owner and start creating projects.
            </p>
            {onRequestCreateOrg ? (
              <Button
                variant="secondary"
                size="sm"
                className="mt-2"
                onClick={() => {
                  onClose();
                  onRequestCreateOrg();
                }}
              >
                Create Organization
              </Button>
            ) : null}
          </div>
        ) : (
          <Select
            label="Organization"
            error={errors.organizationId?.message}
            options={[
              { value: "", label: "Select an organization..." },
              ...manageableOrganizations.map((org) => ({
                value: org.id,
                label: `${org.name} (${org.current_user_role})`,
              })),
            ]}
            {...register("organizationId")}
          />
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <Input
              label="Project Name"
              placeholder="e.g., Customer Onboarding Portal"
              error={errors.name?.message}
              {...register("name")}
            />
          </div>
          <Input
            label="Project Key"
            placeholder="WSP-OPS"
            error={errors.key?.message}
            {...register("key")}
          />
        </div>

        <Textarea
          label="Description (Optional)"
          placeholder="Outline project scope, milestones, and deliverables..."
          error={errors.description?.message}
          {...register("description")}
        />

        <Select
          label="Status"
          error={errors.status?.message}
          options={[
            { value: "planned", label: "Planned" },
            { value: "active", label: "Active" },
            { value: "on_hold", label: "On Hold" },
            { value: "completed", label: "Completed" },
            { value: "archived", label: "Archived" },
          ]}
          {...register("status")}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            type="date"
            label="Start Date"
            error={errors.startDate?.message}
            {...register("startDate")}
          />
          <Input
            type="date"
            label="End Date"
            error={errors.endDate?.message}
            {...register("endDate")}
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            isLoading={createProjectMutation.isPending}
            disabled={manageableOrganizations.length === 0}
          >
            Create Project
          </Button>
        </div>
      </form>
    </Modal>
  );
}
