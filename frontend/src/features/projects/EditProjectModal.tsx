import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button, Input, Modal, Select, Textarea } from "../../components/ui";
import { useUpdateProjectMutation } from "../../hooks/useWorkspaceApi";
import type { ProjectApi } from "../../types/api";
import { extractIsoDatePart } from "../../utils/date";

const editProjectSchema = z
  .object({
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
    startDate: z.string().optional(),
    endDate: z.string().optional(),
  })
  .refine(
    (data) =>
      !data.startDate || !data.endDate || data.endDate >= data.startDate,
    {
      message: "Due date cannot be earlier than start date.",
      path: ["endDate"],
    }
  );

type EditProjectFormValues = z.infer<typeof editProjectSchema>;

interface EditProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  project: ProjectApi;
}

export function EditProjectModal({
  isOpen,
  onClose,
  project,
}: EditProjectModalProps) {
  const updateProjectMutation = useUpdateProjectMutation();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<EditProjectFormValues>({
    resolver: zodResolver(editProjectSchema),
    defaultValues: {
      name: project.name,
      key: project.key,
      description: project.description ?? "",
      status: project.status,
      startDate: extractIsoDatePart(project.start_date) ?? "",
      endDate: extractIsoDatePart(project.end_date) ?? "",
    },
  });

  useEffect(() => {
    if (isOpen) {
      updateProjectMutation.reset();
      reset({
        name: project.name,
        key: project.key,
        description: project.description ?? "",
        status: project.status,
        startDate: extractIsoDatePart(project.start_date) ?? "",
        endDate: extractIsoDatePart(project.end_date) ?? "",
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, project, reset]);

  const onSubmit = async (values: EditProjectFormValues) => {
    await updateProjectMutation.mutateAsync({
      projectId: project.id,
      payload: {
        name: values.name,
        key: values.key.toUpperCase(),
        description: values.description || null,
        status: values.status,
        start_date: values.startDate || null,
        end_date: values.endDate || null,
      },
    });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Edit Project"
      description="Update project details, timeline, and lifecycle status."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {updateProjectMutation.isError ? (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
          >
            {updateProjectMutation.error instanceof Error
              ? updateProjectMutation.error.message
              : "Failed to update project."}
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <Input
              label="Project Name"
              error={errors.name?.message}
              {...register("name")}
            />
          </div>
          <Input
            label="Project Key"
            error={errors.key?.message}
            {...register("key")}
          />
        </div>

        <Textarea
          label="Description (Optional)"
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
            label="Due Date"
            error={errors.endDate?.message}
            {...register("endDate")}
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={updateProjectMutation.isPending}>
            Save Changes
          </Button>
        </div>
      </form>
    </Modal>
  );
}
