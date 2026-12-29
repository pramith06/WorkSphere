import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button, Input, Modal, Select, Textarea } from "../../components/ui";
import { useWorkspace } from "../../context/WorkspaceDataContext";
import {
  useCreateProjectTaskMutation,
  useCreateTaskMutation,
  useOrganizationMembersQuery,
  useProjectsQuery,
} from "../../hooks/useWorkspaceApi";
import { addDaysIso, getTodayIsoDate } from "../../utils/date";

const createTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Task title must be at least 2 characters.")
    .max(255, "Task title must be 255 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(4000, "Description must be 4000 characters or fewer.")
    .optional(),
  projectId: z.string().min(1, "Please select a project."),
  assigneeId: z.string().optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]),
  status: z.enum(["todo", "in_progress", "in_review", "completed"]),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid due date."),
});

type CreateTaskFormValues = z.infer<typeof createTaskSchema>;

interface CreateTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultProjectId?: string;
}

export function CreateTaskModal({
  isOpen,
  onClose,
  defaultProjectId,
}: CreateTaskModalProps) {
  const { addLocalActivity } = useWorkspace();
  const projectsQuery = useProjectsQuery({ limit: 100 });
  const createTaskMutation = useCreateTaskMutation();
  const createProjectTaskMutation = useCreateProjectTaskMutation(
    defaultProjectId ?? ""
  );

  const projects = projectsQuery.data?.items ?? [];
  const defaultDue = addDaysIso(getTodayIsoDate(), 3);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<CreateTaskFormValues>({
    resolver: zodResolver(createTaskSchema),
    defaultValues: {
      title: "",
      description: "",
      projectId: defaultProjectId ?? projects[0]?.id ?? "",
      assigneeId: "",
      priority: "medium",
      status: "todo",
      dueDate: defaultDue,
    },
  });

  const watchedProjectId = watch("projectId");
  const selectedProject = useMemo(
    () => projects.find((p) => p.id === (watchedProjectId || defaultProjectId)),
    [defaultProjectId, projects, watchedProjectId]
  );

  const orgMembersQuery = useOrganizationMembersQuery(
    selectedProject?.organization_id
  );
  const orgMembers = orgMembersQuery.data ?? [];

  useEffect(() => {
    if (isOpen) {
      createTaskMutation.reset();
      createProjectTaskMutation.reset();
      reset({
        title: "",
        description: "",
        projectId: defaultProjectId ?? projects[0]?.id ?? "",
        assigneeId: "",
        priority: "medium",
        status: "todo",
        dueDate: defaultDue,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultDue, defaultProjectId, isOpen, projects.length, reset]);

  const activeMutation = defaultProjectId
    ? createProjectTaskMutation
    : createTaskMutation;

  const onSubmit = async (values: CreateTaskFormValues) => {
    const created = defaultProjectId
      ? await createProjectTaskMutation.mutateAsync({
          title: values.title,
          description: values.description || null,
          assignee_id: values.assigneeId || null,
          priority: values.priority,
          status: values.status,
          due_date: values.dueDate,
        })
      : await createTaskMutation.mutateAsync({
          project_id: values.projectId,
          title: values.title,
          description: values.description || null,
          assignee_id: values.assigneeId || null,
          priority: values.priority,
          status: values.status,
          due_date: values.dueDate,
        });
    addLocalActivity("added task", created.title, created.project_id);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create Task"
      description="Persists to PostgreSQL with project & assignee validation."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {activeMutation.isError ? (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
          >
            {activeMutation.error instanceof Error
              ? activeMutation.error.message
              : "Failed to create task."}
          </div>
        ) : null}

        <Input
          label="Task Title"
          placeholder="e.g., Implement task filtering by priority"
          error={errors.title?.message}
          {...register("title")}
        />

        <Textarea
          label="Description (Optional)"
          placeholder="Acceptance criteria, notes, or implementation context..."
          error={errors.description?.message}
          {...register("description")}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Project"
            disabled={Boolean(defaultProjectId)}
            error={errors.projectId?.message}
            options={[
              { value: "", label: "Select a project..." },
              ...projects.map((p) => ({
                value: p.id,
                label: `${p.key} · ${p.name}`,
              })),
            ]}
            {...register("projectId")}
          />

          <Select
            label="Assignee"
            error={errors.assigneeId?.message}
            options={[
              { value: "", label: "Unassigned" },
              ...orgMembers.map((m) => ({
                value: m.user_id,
                label: `${m.user.full_name} (${m.role})`,
              })),
            ]}
            {...register("assigneeId")}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Select
            label="Priority"
            error={errors.priority?.message}
            options={[
              { value: "low", label: "Low" },
              { value: "medium", label: "Medium" },
              { value: "high", label: "High" },
              { value: "urgent", label: "Urgent" },
            ]}
            {...register("priority")}
          />

          <Select
            label="Status"
            error={errors.status?.message}
            options={[
              { value: "todo", label: "Todo" },
              { value: "in_progress", label: "In Progress" },
              { value: "in_review", label: "In Review" },
              { value: "completed", label: "Completed" },
            ]}
            {...register("status")}
          />

          <Input
            type="date"
            label="Due Date"
            error={errors.dueDate?.message}
            {...register("dueDate")}
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            isLoading={activeMutation.isPending}
            disabled={projects.length === 0}
          >
            Create Task
          </Button>
        </div>
      </form>
    </Modal>
  );
}
