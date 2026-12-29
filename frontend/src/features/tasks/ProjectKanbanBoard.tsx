import { Calendar, Pencil } from "lucide-react";
import { useState } from "react";
import { Avatar, PriorityBadge } from "../../components/ui";
import type { TaskApi, TaskStatus } from "../../types/api";
import { cn } from "../../utils/cn";
import { formatShortDate, isOverdue } from "../../utils/date";
import { TASK_STATUS_LABEL } from "../../utils/taskHelpers";

interface ProjectKanbanBoardProps {
  tasks: TaskApi[];
  canEditTask: (task: TaskApi) => boolean;
  onStatusChange: (taskId: string, nextStatus: TaskStatus) => void;
  onEditTask: (task: TaskApi) => void;
}

const COLUMNS: Array<{
  status: TaskStatus;
  title: string;
  accentClass: string;
}> = [
  { status: "todo", title: "Todo", accentClass: "bg-slate-400" },
  { status: "in_progress", title: "In Progress", accentClass: "bg-indigo-600" },
  { status: "in_review", title: "In Review", accentClass: "bg-sky-500" },
  { status: "completed", title: "Completed", accentClass: "bg-emerald-500" },
];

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

export function ProjectKanbanBoard({
  tasks,
  canEditTask,
  onStatusChange,
  onEditTask,
}: ProjectKanbanBoardProps) {
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dropColumn, setDropColumn] = useState<TaskStatus | null>(null);

  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {COLUMNS.map((col) => {
        const columnTasks = tasks.filter((t) => t.status === col.status);
        const isDropTarget = dropColumn === col.status;

        return (
          <section
            key={col.status}
            aria-label={`${col.title} column`}
            onDragOver={(e) => {
              e.preventDefault();
              if (dropColumn !== col.status) {
                setDropColumn(col.status);
              }
            }}
            onDragLeave={() => {
              if (dropColumn === col.status) {
                setDropColumn(null);
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDropColumn(null);
              const taskId =
                e.dataTransfer.getData("text/plain") || draggedTaskId;
              setDraggedTaskId(null);
              if (!taskId) return;
              const droppedTask = tasks.find((t) => t.id === taskId);
              if (
                droppedTask &&
                droppedTask.status !== col.status &&
                canEditTask(droppedTask)
              ) {
                onStatusChange(droppedTask.id, col.status);
              }
            }}
            className={cn(
              "flex min-h-72 flex-col rounded-xl border bg-slate-100/70 p-3 transition-colors",
              isDropTarget
                ? "border-indigo-400 bg-indigo-50/50"
                : "border-slate-200"
            )}
          >
            <div className="mb-3 flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <span className={cn("h-2.5 w-2.5 rounded-full", col.accentClass)} />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                  {col.title}
                </h3>
              </div>
              <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
                {columnTasks.length}
              </span>
            </div>

            <div className="flex-1 space-y-2.5">
              {columnTasks.length === 0 ? (
                <div className="flex h-24 items-center justify-center rounded-lg border border-dashed border-slate-300 text-xs text-slate-400">
                  No tasks
                </div>
              ) : (
                columnTasks.map((task) => {
                  const editable = canEditTask(task);
                  const overdue = isOverdue(
                    task.due_date,
                    task.status === "completed"
                  );

                  return (
                    <article
                      key={task.id}
                      draggable={editable}
                      onDragStart={(e) => {
                        setDraggedTaskId(task.id);
                        e.dataTransfer.setData("text/plain", task.id);
                      }}
                      onDragEnd={() => {
                        setDraggedTaskId(null);
                        setDropColumn(null);
                      }}
                      className={cn(
                        "rounded-lg border border-slate-200 bg-white p-3.5 shadow-xs transition-shadow hover:shadow-sm",
                        editable ? "cursor-grab active:cursor-grabbing" : ""
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <PriorityBadge priority={task.priority} />
                        {editable ? (
                          <button
                            type="button"
                            aria-label={`Edit task ${task.title}`}
                            onClick={() => onEditTask(task)}
                            className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        ) : null}
                      </div>

                      <h4 className="mt-2 text-sm font-semibold text-slate-900">
                        {task.title}
                      </h4>

                      <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                        {task.assignee ? (
                          <div className="flex min-w-0 items-center gap-1.5">
                            <Avatar
                              name={task.assignee.full_name}
                              initials={getInitials(task.assignee.full_name)}
                              size="xs"
                            />
                            <span className="truncate text-[11px] text-slate-600">
                              {task.assignee.full_name}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            Unassigned
                          </span>
                        )}

                        {task.due_date ? (
                          <span
                            className={cn(
                              "inline-flex shrink-0 items-center gap-1 text-[11px]",
                              overdue
                                ? "font-semibold text-rose-600"
                                : "text-slate-500"
                            )}
                          >
                            <Calendar className="h-3 w-3" />
                            {formatShortDate(task.due_date)}
                          </span>
                        ) : null}
                      </div>

                      {editable ? (
                        <div className="mt-2.5">
                          <select
                            aria-label={`Board status for ${task.title}`}
                            value={task.status}
                            onChange={(e) =>
                              onStatusChange(
                                task.id,
                                e.target.value as TaskStatus
                              )
                            }
                            className="w-full cursor-pointer rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 focus:border-indigo-500 focus:outline-none"
                          >
                            {STATUS_OPTIONS.map((status) => (
                              <option key={status} value={status}>
                                {TASK_STATUS_LABEL[status]}
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : null}
                    </article>
                  );
                })
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
