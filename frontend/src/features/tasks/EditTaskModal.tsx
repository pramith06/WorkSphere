import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button, Input, Modal, Select, Textarea } from "../../components/ui";
import {
  useOrganizationMembersQuery,
  useUpdateTaskMutation,
} from "../../hooks/useWorkspaceApi";
import type { TaskApi } from "../../types/api";
import { extractIsoDatePart } from "../../utils/date";

const editTaskSchema = z.object({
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
  assigneeId: z.string().optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]),
  status: z.enum(["todo", "in_progress", "in_review", "completed"]),
  dueDate: z.string().optional(),
});

type EditTaskFormValues = z.infer<typeof editTaskSchema>;

interface EditTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  task: TaskApi | null;
}

export function EditTaskModal({ isOpen, onClose, task }: EditTaskModalProps) {
  const updateTaskMutation = useUpdateTaskMutation();
  const orgMembersQuery = useOrganizationMembersQuery(task?.organization_id);
  const orgMembers = orgMembersQuery.data ?? [];

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<EditTaskFormValues>({
    resolver: zodResolver(editTaskSchema),
    defaultValues: {
      title: task?.title ?? "",
      description: task?.description ?? "",
      assigneeId: task?.assignee_id ?? "",
      priority: task?.priority ?? "medium",
      status: task?.status ?? "todo",
      dueDate: extractIsoDatePart(task?.due_date) ?? "",
    },
  });

  useEffect(() => {
    if (isOpen && task) {
      updateTaskMutation.reset();
      reset({
        title: task.title,
        description: task.description ?? "",
        assigneeId: task.assignee_id ?? "",
        priority: task.priority,
        status: task.status,
        dueDate: extractIsoDatePart(task.due_date) ?? "",
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, reset, task]);

  if (!task) return null;

  const onSubmit = async (values: EditTaskFormValues) => {
    await updateTaskMutation.mutateAsync({
      taskId: task.id,
      payload: {
        title: values.title,
        description: values.description || null,
        assignee_id: values.assigneeId || null,
        priority: values.priority,
        status: values.status,
        due_date: values.dueDate || null,
      },
    });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Edit Task"
      description="Update task details, assignee, priority, status, or deadline."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {updateTaskMutation.isError ? (
          <div
            role="alert"
            className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
          >
            {updateTaskMutation.error instanceof Error
              ? updateTaskMutation.error.message
              : "Failed to update task."}
          </div>
        ) : null}

        <Input
          label="Task Title"
          error={errors.title?.message}
          {...register("title")}
        />

        <Textarea
          label="Description (Optional)"
          error={errors.description?.message}
          {...register("description")}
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
          <Button type="submit" isLoading={updateTaskMutation.isPending}>
            Save Changes
          </Button>
        </div>
      </form>
    </Modal>
  );
}
