import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Button,
  ErrorState,
  LoadingState,
  PageHeader,
  PriorityBadge,
  StatusBadge,
} from "../components/ui";
import { useProjectsQuery, useTasksQuery } from "../hooks/useWorkspaceApi";
import type { TaskApi } from "../types/api";
import { cn } from "../utils/cn";
import {
  extractIsoDatePart,
  formatDate,
  getTodayIsoDate,
  isOverdue,
} from "../utils/date";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function toIsoDate(year: number, monthIndex: number, day: number): string {
  const month = String(monthIndex + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${month}-${d}`;
}

export function CalendarPage() {
  const tasksQuery = useTasksQuery({ limit: 200 });
  const projectsQuery = useProjectsQuery({ limit: 100 });
  const todayIso = getTodayIsoDate();

  const tasks = tasksQuery.data?.items ?? [];
  const projects = projectsQuery.data?.items ?? [];

  const initialDate = useMemo(
    () => new Date(`${todayIso}T00:00:00`),
    [todayIso]
  );
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const [selectedDate, setSelectedDate] = useState(todayIso);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, TaskApi[]>();
    for (const task of tasks) {
      const datePart = extractIsoDatePart(task.due_date);
      if (!datePart) continue;
      const existing = map.get(datePart) ?? [];
      existing.push(task);
      map.set(datePart, existing);
    }
    return map;
  }, [tasks]);

  const calendarDays = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

    const cells: Array<{ day: number | null; iso: string | null }> = [];
    for (let i = 0; i < firstWeekday; i += 1) {
      cells.push({ day: null, iso: null });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push({ day, iso: toIsoDate(viewYear, viewMonth, day) });
    }
    return cells;
  }, [viewMonth, viewYear]);

  const monthTitle = new Date(viewYear, viewMonth, 1).toLocaleDateString(
    "en-US",
    { month: "long", year: "numeric" }
  );

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    setViewYear(initialDate.getFullYear());
    setViewMonth(initialDate.getMonth());
    setSelectedDate(todayIso);
  };

  const selectedDayTasks = tasksByDate.get(selectedDate) ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Calendar"
        description="Inspect task deadlines retrieved from the WorkSphere Tasks API."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={goPrevMonth}
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button variant="secondary" size="sm" onClick={goToday}>
              Today
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={goNextMonth}
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        }
      />

      {tasksQuery.isLoading ? (
        <LoadingState message="Loading task deadlines from API..." />
      ) : tasksQuery.isError ? (
        <ErrorState
          title="Unable to load task deadlines"
          message={
            tasksQuery.error instanceof Error
              ? tasksQuery.error.message
              : "Failed to fetch tasks."
          }
          onRetry={() => void tasksQuery.refetch()}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                {monthTitle}
              </h2>
              <span className="text-xs text-slate-500">
                Click any day to inspect deadlines
              </span>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-slate-500">
              {WEEKDAYS.map((day) => (
                <div key={day} className="py-2">
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {calendarDays.map((cell, index) => {
                if (!cell.day || !cell.iso) {
                  return (
                    <div
                      key={`empty-${index}`}
                      className="min-h-20 rounded-lg bg-slate-50/50"
                    />
                  );
                }

                const dayTasks = tasksByDate.get(cell.iso) ?? [];
                const isSelected = cell.iso === selectedDate;
                const isToday = cell.iso === todayIso;

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    onClick={() => setSelectedDate(cell.iso!)}
                    className={cn(
                      "flex min-h-20 cursor-pointer flex-col items-start rounded-lg border p-1.5 text-left transition-colors",
                      isSelected
                        ? "border-indigo-500 bg-indigo-50/50 ring-1 ring-indigo-500"
                        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                    )}
                  >
                    <span
                      className={cn(
                        "inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold",
                        isToday
                          ? "bg-indigo-600 text-white"
                          : "text-slate-700"
                      )}
                    >
                      {cell.day}
                    </span>

                    <div className="mt-1 w-full space-y-1">
                      {dayTasks.slice(0, 2).map((task) => {
                        const overdue = isOverdue(
                          task.due_date,
                          task.status === "completed"
                        );
                        return (
                          <div
                            key={task.id}
                            className={cn(
                              "truncate rounded px-1.5 py-0.5 text-[10px] font-medium",
                              task.status === "completed"
                                ? "bg-emerald-50 text-emerald-700"
                                : overdue
                                  ? "bg-rose-50 text-rose-700"
                                  : "bg-indigo-50 text-indigo-700"
                            )}
                          >
                            {task.title}
                          </div>
                        );
                      })}
                      {dayTasks.length > 2 ? (
                        <span className="block px-1 text-[10px] font-medium text-slate-500">
                          +{dayTasks.length - 2} more
                        </span>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <aside className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-base font-semibold text-slate-900">
              {formatDate(selectedDate)}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {selectedDayTasks.length}{" "}
              {selectedDayTasks.length === 1 ? "deadline" : "deadlines"} scheduled
            </p>

            {selectedDayTasks.length === 0 ? (
              <div className="mt-6 rounded-lg border border-dashed border-slate-200 bg-slate-50 p-5 text-center">
                <p className="text-xs text-slate-500">
                  No tasks due on this date.
                </p>
              </div>
            ) : (
              <ul className="mt-4 space-y-3">
                {selectedDayTasks.map((task) => {
                  const project = projects.find(
                    (p) => p.id === task.project_id
                  );
                  return (
                    <li
                      key={task.id}
                      className="rounded-lg border border-slate-200 p-3.5"
                    >
                      <p className="text-sm font-semibold text-slate-900">
                        {task.title}
                      </p>
                      {project ? (
                        <Link
                          to={`/projects/${project.id}`}
                          className="mt-1 inline-block text-xs font-medium text-indigo-600 hover:text-indigo-700"
                        >
                          {project.key} &middot; {project.name}
                        </Link>
                      ) : null}
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <PriorityBadge priority={task.priority} />
                        <StatusBadge status={task.status} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
