import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FolderKanban,
  ListTodo,
  Plus,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  PriorityBadge,
  ProgressBar,
  StatCard,
  StatusBadge,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useWorkspace } from "../context/WorkspaceDataContext";
import { SystemHealthBanner } from "../features/dashboard/SystemHealthBanner";
import { TaskDistributionChart } from "../features/dashboard/TaskDistributionChart";
import { CreateOrganizationModal } from "../features/projects/CreateOrganizationModal";
import { CreateProjectModal } from "../features/projects/CreateProjectModal";
import { CreateTaskModal } from "../features/tasks/CreateTaskModal";
import {
  useProjectsQuery,
  useTasksQuery,
  useUpdateTaskMutation,
} from "../hooks/useWorkspaceApi";
import { formatShortDate, isOverdue } from "../utils/date";

export function DashboardPage() {
  const location = useLocation();
  const { user, getRoleForOrganization } = useAuth();
  const { activity, getMemberById, addLocalActivity } = useWorkspace();
  const [showWelcomeNotice, setShowWelcomeNotice] = useState(
    Boolean(
      (location.state as { justRegistered?: boolean } | null)?.justRegistered
    )
  );

  const projectsQuery = useProjectsQuery({ limit: 50 });
  const tasksQuery = useTasksQuery({ limit: 100 });
  const updateTaskMutation = useUpdateTaskMutation();

  const [createOrgOpen, setCreateOrgOpen] = useState(false);
  const [createProjectOpen, setCreateProjectOpen] = useState(false);
  const [createTaskOpen, setCreateTaskOpen] = useState(false);

  const projects = projectsQuery.data?.items ?? [];
  const tasks = tasksQuery.data?.items ?? [];

  const canCreateProject = Boolean(
    user?.memberships.some((m) => m.role === "owner" || m.role === "admin")
  );

  const stats = useMemo(() => {
    const completedCount = tasks.filter((t) => t.status === "completed").length;
    const overdueCount = tasks.filter((t) =>
      isOverdue(t.due_date, t.status === "completed")
    ).length;

    return {
      totalProjects: projectsQuery.data?.total ?? projects.length,
      activeProjects: projects.filter((p) => p.status === "active").length,
      totalTasks: tasksQuery.data?.total ?? tasks.length,
      completedTasks: completedCount,
      overdueTasks: overdueCount,
    };
  }, [projects, projectsQuery.data?.total, tasks, tasksQuery.data?.total]);

  const recentProjects = useMemo(() => projects.slice(0, 3), [projects]);

  const myTasks = useMemo(
    () =>
      [...tasks]
        .sort((a, b) =>
          (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999")
        )
        .slice(0, 5),
    [tasks]
  );

  const upcomingDeadlines = useMemo(
    () =>
      tasks
        .filter((t) => t.status !== "completed" && Boolean(t.due_date))
        .sort((a, b) =>
          (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999")
        )
        .slice(0, 5),
    [tasks]
  );

  const isLoading = projectsQuery.isLoading || tasksQuery.isLoading;
  const apiError = projectsQuery.error ?? tasksQuery.error;

  const firstName = user?.full_name.split(" ")[0] ?? "there";

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${firstName}`}
        description="Authenticated tenant-scoped view across your organizations, projects, and tasks."
        actions={
          <>
            {canCreateProject ? (
              <Button
                variant="secondary"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={() => setCreateProjectOpen(true)}
              >
                New Project
              </Button>
            ) : (
              <Button
                variant="secondary"
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={() => setCreateOrgOpen(true)}
              >
                New Organization
              </Button>
            )}
            <Button
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => setCreateTaskOpen(true)}
              disabled={projects.length === 0}
            >
              New Task
            </Button>
          </>
        }
      />

      <SystemHealthBanner />

      {showWelcomeNotice ? (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800"
        >
          <span>
            Account created successfully! Welcome to WorkSphere,{" "}
            <strong>{user?.full_name}</strong>.
          </span>
          <button
            type="button"
            onClick={() => setShowWelcomeNotice(false)}
            className="cursor-pointer font-semibold text-emerald-700 hover:underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {isLoading ? (
        <LoadingState message="Loading projects and tasks from backend API..." />
      ) : apiError ? (
        <ErrorState
          title="Could not load workspace data from API"
          message={
            apiError instanceof Error
              ? apiError.message
              : "Backend API request failed."
          }
          onRetry={() => {
            void projectsQuery.refetch();
            void tasksQuery.refetch();
          }}
        />
      ) : (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              title="Total Projects"
              value={stats.totalProjects}
              subtitle={`${stats.activeProjects} currently active`}
              icon={<FolderKanban className="h-5 w-5" />}
              tone="indigo"
            />
            <StatCard
              title="Total Tasks"
              value={stats.totalTasks}
              subtitle="Across your accessible organizations"
              icon={<ListTodo className="h-5 w-5" />}
              tone="sky"
            />
            <StatCard
              title="Completed Tasks"
              value={stats.completedTasks}
              subtitle={
                stats.totalTasks > 0
                  ? `${Math.round((stats.completedTasks / stats.totalTasks) * 100)}% completion rate`
                  : "No tasks yet"
              }
              icon={<CheckCircle2 className="h-5 w-5" />}
              tone="emerald"
            />
            <StatCard
              title="Overdue Tasks"
              value={stats.overdueTasks}
              subtitle={
                stats.overdueTasks > 0
                  ? "Requires immediate attention"
                  : "All deadlines on track"
              }
              icon={<AlertCircle className="h-5 w-5" />}
              tone="rose"
            />
          </section>

          <TaskDistributionChart tasks={tasks} />

          <section className="grid gap-6 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900">
                  Recent Projects
                </h2>
                <Link
                  to="/projects"
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
                >
                  View all projects &rarr;
                </Link>
              </div>

              {recentProjects.length === 0 ? (
                <EmptyState
                  title="No projects in your workspace yet"
                  description={
                    canCreateProject
                      ? "Create your first project to begin tracking tasks in PostgreSQL."
                      : "Create an organization (or ask an Owner/Admin to create a project) to get started."
                  }
                  action={
                    canCreateProject ? (
                      <Button onClick={() => setCreateProjectOpen(true)}>
                        Create Project
                      </Button>
                    ) : (
                      <Button onClick={() => setCreateOrgOpen(true)}>
                        Create Organization
                      </Button>
                    )
                  }
                />
              ) : (
                <div className="grid gap-4 sm:grid-cols-3">
                  {recentProjects.map((project) => (
                    <Link
                      key={project.id}
                      to={`/projects/${project.id}`}
                      className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition-all hover:border-indigo-300 hover:shadow-sm"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-medium text-slate-500">
                            {project.key}
                          </span>
                          <StatusBadge status={project.status} />
                        </div>
                        <h3 className="mt-2.5 text-sm font-semibold text-slate-900 group-hover:text-indigo-600">
                          {project.name}
                        </h3>
                        <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                          {project.description ?? "No description provided."}
                        </p>
                      </div>
                      <div className="mt-4 space-y-2">
                        <ProgressBar value={project.progress} />
                        <p className="text-[11px] text-slate-400">
                          {project.end_date
                            ? `Due ${formatShortDate(project.end_date)}`
                            : "No end date"}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Workspace Tasks
                    </h2>
                    <p className="text-xs text-slate-500">
                      Latest accessible tasks persisted via FastAPI
                    </p>
                  </div>
                  <Link
                    to="/my-tasks"
                    className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
                  >
                    Manage tasks &rarr;
                  </Link>
                </div>

                {myTasks.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-500">
                    No tasks found. Create a task inside any accessible project.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100">
                    {myTasks.map((task) => {
                      const project = projects.find(
                        (p) => p.id === task.project_id
                      );
                      const role = getRoleForOrganization(task.organization_id);
                      const canEditTask =
                        role === "owner" ||
                        role === "admin" ||
                        task.assignee_id === user?.id ||
                        task.reporter_id === user?.id;
                      const overdue = isOverdue(
                        task.due_date,
                        task.status === "completed"
                      );
                      return (
                        <li
                          key={task.id}
                          className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                        >
                          <div className="flex min-w-0 items-start gap-3">
                            <input
                              type="checkbox"
                              checked={task.status === "completed"}
                              disabled={
                                !canEditTask || updateTaskMutation.isPending
                              }
                              title={
                                canEditTask
                                  ? undefined
                                  : "Members can only update tasks assigned to or reported by them"
                              }
                              aria-label={`Mark "${task.title}" completed`}
                              onChange={(e) => {
                                const nextStatus = e.target.checked
                                  ? "completed"
                                  : "todo";
                                updateTaskMutation.mutate(
                                  {
                                    taskId: task.id,
                                    payload: { status: nextStatus },
                                  },
                                  {
                                    onSuccess: () => {
                                      addLocalActivity(
                                        nextStatus === "completed"
                                          ? "completed"
                                          : "reopened",
                                        task.title,
                                        task.project_id
                                      );
                                    },
                                  }
                                );
                              }}
                              className="mt-0.5 h-4 w-4 cursor-pointer rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
                            />
                            <div className="min-w-0">
                              <p
                                className={`truncate text-sm font-medium ${
                                  task.status === "completed"
                                    ? "text-slate-400 line-through"
                                    : "text-slate-900"
                                }`}
                              >
                                {task.title}
                              </p>
                              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                                {project ? <span>{project.key}</span> : null}
                                {task.due_date ? (
                                  <>
                                    <span>&middot;</span>
                                    <span
                                      className={
                                        overdue ? "font-medium text-rose-600" : ""
                                      }
                                    >
                                      Due {formatShortDate(task.due_date)}
                                    </span>
                                  </>
                                ) : null}
                              </div>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2 pl-7 sm:pl-0">
                            <PriorityBadge priority={task.priority} />
                            <StatusBadge status={task.status} />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>

            <div className="space-y-6">
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h2 className="text-base font-semibold text-slate-900">
                    Upcoming Deadlines
                  </h2>
                  <Link
                    to="/calendar"
                    className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
                  >
                    Calendar &rarr;
                  </Link>
                </div>

                {upcomingDeadlines.length === 0 ? (
                  <p className="py-5 text-center text-xs text-slate-500">
                    No open task deadlines scheduled.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-3">
                    {upcomingDeadlines.map((task) => {
                      const overdue = isOverdue(task.due_date, false);
                      const project = projects.find(
                        (p) => p.id === task.project_id
                      );
                      return (
                        <li
                          key={task.id}
                          className="flex items-start justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50/70 p-3"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-semibold text-slate-900">
                              {task.title}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              {project?.name ?? "Workspace"}
                            </p>
                          </div>
                          <Badge tone={overdue ? "error" : "indigo"}>
                            <Clock className="h-3 w-3" />
                            {formatShortDate(task.due_date)}
                          </Badge>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h2 className="text-base font-semibold text-slate-900">
                    Recent Activity
                  </h2>
                  <Badge tone="neutral">Preview</Badge>
                </div>
                <ul className="mt-3 space-y-3.5">
                  {activity.slice(0, 5).map((item) => {
                    const actor = getMemberById(item.actorId);
                    return (
                      <li key={item.id} className="flex items-start gap-3">
                        {actor ? (
                          <Avatar
                            name={actor.name}
                            initials={actor.initials}
                            colorClass={actor.avatarColor}
                            size="xs"
                          />
                        ) : null}
                        <div className="min-w-0 flex-1 text-xs leading-relaxed">
                          <p className="text-slate-700">
                            <span className="font-semibold text-slate-900">
                              {actor?.name ?? "Teammate"}
                            </span>{" "}
                            {item.action}{" "}
                            <span className="font-medium text-slate-900">
                              {item.targetTitle}
                            </span>
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {item.timestamp}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </section>
        </>
      )}

      <CreateOrganizationModal
        isOpen={createOrgOpen}
        onClose={() => setCreateOrgOpen(false)}
        onCreated={() => setCreateProjectOpen(true)}
      />
      <CreateProjectModal
        isOpen={createProjectOpen}
        onClose={() => setCreateProjectOpen(false)}
        onRequestCreateOrg={() => setCreateOrgOpen(true)}
      />
      <CreateTaskModal
        isOpen={createTaskOpen}
        onClose={() => setCreateTaskOpen(false)}
      />
    </div>
  );
}
