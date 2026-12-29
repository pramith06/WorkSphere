import { ChevronLeft, ChevronRight, LayoutGrid, List, Plus, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useWorkspace } from "../context/WorkspaceDataContext";
import { CreateTaskModal } from "../features/tasks/CreateTaskModal";
import { EditTaskModal } from "../features/tasks/EditTaskModal";
import { TaskCard } from "../features/tasks/TaskCard";
import { TaskTable } from "../features/tasks/TaskTable";
import {
  useDeleteTaskMutation,
  useProjectsQuery,
  useTasksQuery,
  useUpdateTaskMutation,
} from "../hooks/useWorkspaceApi";
import type {
  SortOrder,
  TaskApi,
  TaskPriority,
  TaskSortField,
  TaskStatus,
} from "../types/api";
import { cn } from "../utils/cn";

const PAGE_SIZE = 10;

export function TasksPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, getRoleForOrganization } = useAuth();
  const { addLocalActivity } = useWorkspace();

  const [scope, setScope] = useState<"assigned" | "all">("assigned");
  const [search, setSearch] = useState(searchParams.get("q") ?? "");
  const [projectFilter, setProjectFilter] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<"all" | TaskStatus>("all");
  const [priorityFilter, setPriorityFilter] = useState<"all" | TaskPriority>(
    "all"
  );
  const [dueDateFilter, setDueDateFilter] = useState<string>("");
  const [sortBy, setSortBy] = useState<TaskSortField>("created_at");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");
  const [page, setPage] = useState<number>(1);
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskApi | null>(null);

  const projectsQuery = useProjectsQuery({ page: 1, page_size: 100 });
  const tasksQuery = useTasksQuery({
    page,
    page_size: PAGE_SIZE,
    project_id: projectFilter || undefined,
    assigned_to_me: scope === "assigned",
    status: statusFilter === "all" ? undefined : statusFilter,
    priority: priorityFilter === "all" ? undefined : priorityFilter,
    due_date: dueDateFilter || undefined,
    search: search.trim() || undefined,
    sort_by: sortBy,
    sort_order: sortOrder,
  });
  const updateTaskMutation = useUpdateTaskMutation();
  const deleteTaskMutation = useDeleteTaskMutation();

  useEffect(() => {
    const q = searchParams.get("q");
    if (q !== null) {
      setSearch(q);
      setScope("all");
    }
  }, [searchParams]);

  const projects = projectsQuery.data?.items ?? [];
  const tasks = tasksQuery.data?.items ?? [];
  const total = tasksQuery.data?.total ?? 0;
  const totalPages = tasksQuery.data?.total_pages ?? 1;

  const projectMap = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects]
  );

  const canEditTask = (task: TaskApi): boolean => {
    const role = getRoleForOrganization(task.organization_id);
    if (role === "owner" || role === "admin") return true;
    return task.assignee_id === user?.id || task.reporter_id === user?.id;
  };

  const canDeleteTask = (task: TaskApi): boolean => {
    const role = getRoleForOrganization(task.organization_id);
    return role === "owner" || role === "admin";
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setPage(1);
    if (searchParams.has("q")) {
      setSearchParams({}, { replace: true });
    }
  };

  const handleStatusChange = (taskId: string, nextStatus: TaskStatus) => {
    const target = tasks.find((t) => t.id === taskId);
    updateTaskMutation.mutate(
      { taskId, payload: { status: nextStatus } },
      {
        onSuccess: () => {
          if (target) {
            addLocalActivity(
              `updated status to ${nextStatus.replace("_", " ")} on`,
              target.title,
              target.project_id
            );
          }
        },
      }
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Tasks"
        description="Server-filtered, sorted, and paginated tasks across your accessible WorkSphere projects."
        actions={
          <Button
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setModalOpen(true)}
            disabled={projects.length === 0}
          >
            Create Task
          </Button>
        }
      />

      {/* Scope Toggle + View Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => {
              setScope("assigned");
              setPage(1);
            }}
            className={cn(
              "cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              scope === "assigned"
                ? "bg-indigo-600 text-white"
                : "text-slate-600 hover:bg-slate-100"
            )}
          >
            Assigned to Me
          </button>
          <button
            type="button"
            onClick={() => {
              setScope("all");
              setPage(1);
            }}
            className={cn(
              "cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              scope === "all"
                ? "bg-indigo-600 text-white"
                : "text-slate-600 hover:bg-slate-100"
            )}
          >
            All Accessible Tasks
          </button>
        </div>

        <div
          className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 shadow-xs"
          role="group"
          aria-label="Task view mode"
        >
          <button
            type="button"
            onClick={() => setViewMode("table")}
            aria-label="Table view"
            aria-pressed={viewMode === "table"}
            className={cn(
              "cursor-pointer rounded-md p-1.5 transition-colors",
              viewMode === "table"
                ? "bg-indigo-50 text-indigo-600"
                : "text-slate-500 hover:text-slate-800"
            )}
          >
            <List className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode("cards")}
            aria-label="Cards view"
            aria-pressed={viewMode === "cards"}
            className={cn(
              "cursor-pointer rounded-md p-1.5 transition-colors",
              viewMode === "cards"
                ? "bg-indigo-50 text-indigo-600"
                : "text-slate-500 hover:text-slate-800"
            )}
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Filters & Sorting */}
      <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs md:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Search by task title..."
            aria-label="Search tasks"
            className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by project"
          value={projectFilter}
          onChange={(e) => {
            setProjectFilter(e.target.value);
            setPage(1);
          }}
          className="h-9 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none"
        >
          <option value="">All Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.key} · {p.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as "all" | TaskStatus);
            setPage(1);
          }}
          className="h-9 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none"
        >
          <option value="all">All Statuses</option>
          <option value="todo">Todo</option>
          <option value="in_progress">In Progress</option>
          <option value="in_review">In Review</option>
          <option value="completed">Completed</option>
        </select>

        <select
          aria-label="Filter by priority"
          value={priorityFilter}
          onChange={(e) => {
            setPriorityFilter(e.target.value as "all" | TaskPriority);
            setPage(1);
          }}
          className="h-9 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none"
        >
          <option value="all">All Priorities</option>
          <option value="urgent">Urgent</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>

        <div className="flex gap-2">
          <input
            type="date"
            aria-label="Filter by due date"
            value={dueDateFilter}
            onChange={(e) => {
              setDueDateFilter(e.target.value);
              setPage(1);
            }}
            className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none"
          />
          <select
            aria-label="Sort tasks"
            value={`${sortBy}:${sortOrder}`}
            onChange={(e) => {
              const [field, order] = e.target.value.split(":") as [
                TaskSortField,
                SortOrder,
              ];
              setSortBy(field);
              setSortOrder(order);
              setPage(1);
            }}
            className="h-9 cursor-pointer rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none"
          >
            <option value="created_at:desc">Newest</option>
            <option value="created_at:asc">Oldest</option>
            <option value="due_date:asc">Due Soonest</option>
            <option value="due_date:desc">Due Latest</option>
            <option value="priority:desc">Highest Priority</option>
            <option value="priority:asc">Lowest Priority</option>
          </select>
        </div>
      </div>

      {tasksQuery.isLoading ? (
        <LoadingState message="Fetching tasks from backend API..." />
      ) : tasksQuery.isError ? (
        <ErrorState
          title="Unable to load tasks"
          message={
            tasksQuery.error instanceof Error
              ? tasksQuery.error.message
              : "Failed to fetch tasks from FastAPI."
          }
          onRetry={() => void tasksQuery.refetch()}
        />
      ) : tasks.length === 0 ? (
        <EmptyState
          title={
            scope === "assigned"
              ? "No tasks assigned to you"
              : "No matching tasks found"
          }
          description={
            projects.length === 0
              ? "Create an organization and a project on the Projects page before adding tasks."
              : scope === "assigned"
                ? "Switch to 'All Accessible Tasks' or create a task and assign it to yourself."
                : "Adjust your filters or create a new task."
          }
          action={
            projects.length > 0 ? (
              <Button onClick={() => setModalOpen(true)}>Create Task</Button>
            ) : undefined
          }
        />
      ) : (
        <>
          {viewMode === "table" ? (
            <TaskTable
              tasks={tasks}
              getProjectById={(id) => projectMap.get(id)}
              onStatusChange={handleStatusChange}
              onEdit={(task) => setEditingTask(task)}
              onDelete={(taskId) => deleteTaskMutation.mutate(taskId)}
              canEditTask={canEditTask}
              canDeleteTask={canDeleteTask}
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {tasks.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  project={projectMap.get(task.project_id)}
                  onStatusChange={handleStatusChange}
                  onEdit={(t) => setEditingTask(t)}
                  onDelete={(taskId) => deleteTaskMutation.mutate(taskId)}
                  canEdit={canEditTask(task)}
                  canDelete={canDeleteTask(task)}
                />
              ))}
            </div>
          )}

          {/* Server Pagination Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 shadow-xs">
            <span>
              Showing page <strong>{page}</strong> of{" "}
              <strong>{totalPages}</strong> ({total} total{" "}
              {total === 1 ? "task" : "tasks"})
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<ChevronLeft className="h-3.5 w-3.5" />}
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </>
      )}

      <CreateTaskModal isOpen={modalOpen} onClose={() => setModalOpen(false)} />
      <EditTaskModal
        isOpen={Boolean(editingTask)}
        onClose={() => setEditingTask(null)}
        task={editingTask}
      />
    </div>
  );
}
