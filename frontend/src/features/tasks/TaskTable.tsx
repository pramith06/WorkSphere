import { Pencil, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { Avatar, PriorityBadge, StatusBadge } from "../../components/ui";
import type { ProjectApi, TaskApi, TaskStatus } from "../../types/api";
import { cn } from "../../utils/cn";
import { formatDate, isOverdue } from "../../utils/date";
import { TASK_STATUS_LABEL } from "../../utils/taskHelpers";

interface TaskTableProps {
  tasks: TaskApi[];
  getProjectById: (id: string) => ProjectApi | undefined;
  onStatusChange?: (taskId: string, nextStatus: TaskStatus) => void;
  onEdit?: (task: TaskApi) => void;
  onDelete?: (taskId: string) => void;
  canEditTask?: (task: TaskApi) => boolean;
  canDeleteTask?: (task: TaskApi) => boolean;
  hideProjectColumn?: boolean;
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

export function TaskTable({
  tasks,
  getProjectById,
  onStatusChange,
  onEdit,
  onDelete,
  canEditTask,
  canDeleteTask,
  hideProjectColumn = false,
}: TaskTableProps) {
  const showActionsColumn =
    (Boolean(onEdit) &&
      tasks.some((task) => (canEditTask ? canEditTask(task) : true))) ||
    (Boolean(onDelete) &&
      tasks.some((task) => (canDeleteTask ? canDeleteTask(task) : true)));

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead className="bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th scope="col" className="px-4 py-3">
                Task
              </th>
              {!hideProjectColumn ? (
                <th scope="col" className="px-4 py-3">
                  Project
                </th>
              ) : null}
              <th scope="col" className="px-4 py-3">
                Assignee
              </th>
              <th scope="col" className="px-4 py-3">
                Priority
              </th>
              <th scope="col" className="px-4 py-3">
                Due Date
              </th>
              <th scope="col" className="px-4 py-3">
                Status
              </th>
              {showActionsColumn ? (
                <th scope="col" className="px-4 py-3 text-right">
                  Actions
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {tasks.map((task) => {
              const project = getProjectById(task.project_id);
              const projectLabel = project?.name ?? task.project_name;
              const overdue = isOverdue(
                task.due_date,
                task.status === "completed"
              );
              const allowEdit = canEditTask ? canEditTask(task) : true;
              const allowDelete = canDeleteTask ? canDeleteTask(task) : true;

              return (
                <tr
                  key={task.id}
                  className="transition-colors hover:bg-slate-50/70"
                >
                  <td className="max-w-md px-4 py-3.5">
                    <p className="font-medium text-slate-900">{task.title}</p>
                    {task.description ? (
                      <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                        {task.description}
                      </p>
                    ) : null}
                  </td>

                  {!hideProjectColumn ? (
                    <td className="whitespace-nowrap px-4 py-3.5">
                      {projectLabel ? (
                        <Link
                          to={`/projects/${task.project_id}`}
                          className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" />
                          {projectLabel}
                        </Link>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                  ) : null}

                  <td className="whitespace-nowrap px-4 py-3.5">
                    {task.assignee ? (
                      <div className="flex items-center gap-2">
                        <Avatar
                          name={task.assignee.full_name}
                          initials={getInitials(task.assignee.full_name)}
                          size="xs"
                        />
                        <span className="text-xs text-slate-700">
                          {task.assignee.full_name}
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-slate-400">Unassigned</span>
                    )}
                  </td>

                  <td className="whitespace-nowrap px-4 py-3.5">
                    <PriorityBadge priority={task.priority} />
                  </td>

                  <td className="whitespace-nowrap px-4 py-3.5 text-xs">
                    <span
                      className={cn(
                        overdue ? "font-semibold text-rose-600" : "text-slate-600"
                      )}
                    >
                      {formatDate(task.due_date)}
                      {overdue ? " · Overdue" : ""}
                    </span>
                  </td>

                  <td className="whitespace-nowrap px-4 py-3.5">
                    {onStatusChange && allowEdit ? (
                      <select
                        aria-label={`Status for ${task.title}`}
                        value={task.status}
                        onChange={(e) =>
                          onStatusChange(task.id, e.target.value as TaskStatus)
                        }
                        className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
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
                  </td>

                  {showActionsColumn ? (
                    <td className="whitespace-nowrap px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        {onEdit && allowEdit ? (
                          <button
                            type="button"
                            aria-label={`Edit task ${task.title}`}
                            onClick={() => onEdit(task)}
                            className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                        ) : null}
                        {onDelete && allowDelete ? (
                          <button
                            type="button"
                            aria-label={`Delete task ${task.title}`}
                            onClick={() => onDelete(task.id)}
                            className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        ) : null}
                      </div>
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
