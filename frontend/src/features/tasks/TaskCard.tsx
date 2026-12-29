import { Calendar, Pencil, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { Avatar, PriorityBadge, StatusBadge } from "../../components/ui";
import type { ProjectApi, TaskApi, TaskStatus } from "../../types/api";
import { cn } from "../../utils/cn";
import { formatShortDate, isOverdue } from "../../utils/date";
import { TASK_STATUS_LABEL } from "../../utils/taskHelpers";

interface TaskCardProps {
  task: TaskApi;
  project?: ProjectApi;
  onStatusChange?: (taskId: string, nextStatus: TaskStatus) => void;
  onEdit?: (task: TaskApi) => void;
  onDelete?: (taskId: string) => void;
  canEdit?: boolean;
  canDelete?: boolean;
}

const STATUS_OPTIONS: TaskStatus[] = [
  "todo",
  "in_progress",
  "in_review",
  "completed",
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "WS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function TaskCard({
  task,
  project,
  onStatusChange,
  onEdit,
  onDelete,
  canEdit = true,
  canDelete = true,
}: TaskCardProps) {
  const overdue = isOverdue(task.due_date, task.status === "completed");
  const projectName = project?.name ?? task.project_name;
  const projectKey = project?.key ?? task.project_key;

  return (
    <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition-colors hover:border-slate-300">
      <div>
        <div className="flex items-center justify-between gap-2">
          {projectKey || projectName ? (
            <Link
              to={`/projects/${task.project_id}`}
              className="truncate rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600 hover:text-indigo-600"
            >
              {projectKey ?? projectName}
            </Link>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-1">
            <PriorityBadge priority={task.priority} />
            {onEdit && canEdit ? (
              <button
                type="button"
                aria-label={`Edit task ${task.title}`}
                onClick={() => onEdit(task)}
                className="cursor-pointer rounded p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
            ) : null}
            {onDelete && canDelete ? (
              <button
                type="button"
                aria-label={`Delete task ${task.title}`}
                onClick={() => onDelete(task.id)}
                className="cursor-pointer rounded p-1 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
        </div>

        <h3 className="mt-2.5 text-sm font-semibold text-slate-900">
          {task.title}
        </h3>
        {task.description ? (
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">
            {task.description}
          </p>
        ) : null}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <div className="flex items-center gap-2">
          {task.assignee ? (
            <Avatar
              name={task.assignee.full_name}
              initials={getInitials(task.assignee.full_name)}
              size="xs"
            />
          ) : null}
          <span
            className={cn(
              "inline-flex items-center gap-1 text-xs",
              overdue ? "font-medium text-rose-600" : "text-slate-500"
            )}
          >
            <Calendar className="h-3.5 w-3.5" />
            {formatShortDate(task.due_date)}
            {overdue ? " (Overdue)" : ""}
          </span>
        </div>

        {onStatusChange && canEdit ? (
          <select
            aria-label={`Change status for ${task.title}`}
            value={task.status}
            onChange={(e) =>
              onStatusChange(task.id, e.target.value as TaskStatus)
            }
            className="cursor-pointer rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            {STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>
                {TASK_STATUS_LABEL[status]}
              </option>
            ))}
          </select>
        ) : (
          <StatusBadge status={task.status} />
        )}
      </div>
    </div>
  );
}
