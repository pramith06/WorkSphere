import {
  Archive,
  ArrowLeft,
  Calendar,
  Kanban,
  List,
  Pencil,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  ProgressBar,
  StatusBadge,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useWorkspace } from "../context/WorkspaceDataContext";
import { EditProjectModal } from "../features/projects/EditProjectModal";
import { ProjectMembersPanel } from "../features/projects/ProjectMembersPanel";
import { CreateTaskModal } from "../features/tasks/CreateTaskModal";
import { EditTaskModal } from "../features/tasks/EditTaskModal";
import { ProjectKanbanBoard } from "../features/tasks/ProjectKanbanBoard";
import { TaskTable } from "../features/tasks/TaskTable";
import {
  useDeleteProjectMutation,
  useDeleteTaskMutation,
  useOrganizationsQuery,
  useProjectMembersQuery,
  useProjectQuery,
  useProjectTasksQuery,
  useUpdateProjectMutation,
  useUpdateTaskMutation,
} from "../hooks/useWorkspaceApi";
import { ApiError } from "../services/apiClient";
import type { TaskApi, TaskStatus } from "../types/api";
import { cn } from "../utils/cn";
import { formatDate } from "../utils/date";
import { AccessDeniedPage } from "./AccessDeniedPage";

type DetailTab = "board" | "list" | "members";

export function ProjectDetailsPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const { user, getRoleForOrganization } = useAuth();
  const { addLocalActivity } = useWorkspace();

  const projectQuery = useProjectQuery(projectId);
  const orgsQuery = useOrganizationsQuery({ limit: 50 });
  const projectMembersQuery = useProjectMembersQuery(projectId);
  const tasksQuery = useProjectTasksQuery(projectId, {
    page: 1,
    page_size: 200,
    sort_by: "position",
    sort_order: "asc",
  });

  const updateTaskMutation = useUpdateTaskMutation();
  const deleteTaskMutation = useDeleteTaskMutation();
  const updateProjectMutation = useUpdateProjectMutation();
  const deleteProjectMutation = useDeleteProjectMutation();

  const [activeTab, setActiveTab] = useState<DetailTab>("board");
  const [createTaskOpen, setCreateTaskOpen] = useState(false);
  const [editProjectOpen, setEditProjectOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskApi | null>(null);

  const project = projectQuery.data;
  const projectTasks = tasksQuery.data?.items ?? [];
  const projectMembers = projectMembersQuery.data ?? [];

  const organization = useMemo(
    () =>
      project
        ? orgsQuery.data?.items.find((o) => o.id === project.organization_id)
        : undefined,
    [orgsQuery.data?.items, project]
  );

  const orgRole = getRoleForOrganization(project?.organization_id);
  const callerProjectRole = projectMembers.find(
    (m) => m.user_id === user?.id
  )?.role;

  const isOwner = orgRole === "owner";
  const isOwnerOrAdmin = orgRole === "owner" || orgRole === "admin";
  const canManageProject = isOwnerOrAdmin || callerProjectRole === "manager";
  const canWriteTasks = isOwnerOrAdmin || callerProjectRole !== "viewer";

  const canEditTask = (task: TaskApi): boolean => {
    if (!canWriteTasks) return false;
    if (canManageProject) return true;
    return task.assignee_id === user?.id || task.reporter_id === user?.id;
  };

  const taskSummary = useMemo(
    () => ({
      todo: projectTasks.filter((t) => t.status === "todo").length,
      in_progress: projectTasks.filter((t) => t.status === "in_progress").length,
      in_review: projectTasks.filter((t) => t.status === "in_review").length,
      completed: projectTasks.filter((t) => t.status === "completed").length,
    }),
    [projectTasks]
  );

  const handleTaskStatusChange = (taskId: string, nextStatus: TaskStatus) => {
    const target = projectTasks.find((t) => t.id === taskId);
    updateTaskMutation.mutate(
      { taskId, payload: { status: nextStatus } },
      {
        onSuccess: () => {
          if (target) {
            addLocalActivity(
              `moved to ${nextStatus.replace("_", " ")}`,
              target.title,
              project?.id
            );
          }
        },
      }
    );
  };

  if (projectQuery.isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Project Details"
          breadcrumbs={[
            { label: "Projects", to: "/projects" },
            { label: "Loading..." },
          ]}
        />
        <LoadingState message="Loading project details from FastAPI..." />
      </div>
    );
  }

  if (projectQuery.isError) {
    if (
      projectQuery.error instanceof ApiError &&
      projectQuery.error.status === 403
    ) {
      return (
        <AccessDeniedPage message="You do not belong to the organization or project team for this project." />
      );
    }

    if (
      projectQuery.error instanceof ApiError &&
      projectQuery.error.status === 404
    ) {
      return (
        <div className="space-y-6">
          <PageHeader
            title="Project Not Found"
            breadcrumbs={[
              { label: "Projects", to: "/projects" },
              { label: "Not Found" },
            ]}
          />
          <EmptyState
            title="We couldn't find that project"
            description="No project exists with that ID in PostgreSQL."
            action={
              <Link to="/projects">
                <Button leftIcon={<ArrowLeft className="h-4 w-4" />}>
                  Back to Projects
                </Button>
              </Link>
            }
          />
        </div>
      );
    }

    return (
      <div className="space-y-6">
        <PageHeader
          title="Project Details"
          breadcrumbs={[
            { label: "Projects", to: "/projects" },
            { label: "Error" },
          ]}
        />
        <ErrorState
          title="Unable to load project"
          message={
            projectQuery.error instanceof Error
              ? projectQuery.error.message
              : "Failed to fetch project."
          }
          onRetry={() => void projectQuery.refetch()}
        />
      </div>
    );
  }

  if (!project) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={project.name}
        description={project.description ?? "No project description provided."}
        breadcrumbs={[
          { label: "Projects", to: "/projects" },
          { label: project.name },
        ]}
        actions={
          <>
            <Link to="/projects">
              <Button
                variant="secondary"
                leftIcon={<ArrowLeft className="h-4 w-4" />}
              >
                All Projects
              </Button>
            </Link>
            {canManageProject ? (
              <>
                <Button
                  variant="secondary"
                  leftIcon={<Pencil className="h-4 w-4" />}
                  onClick={() => setEditProjectOpen(true)}
                >
                  Edit Project
                </Button>
                {project.status !== "archived" ? (
                  <Button
                    variant="secondary"
                    leftIcon={<Archive className="h-4 w-4" />}
                    isLoading={updateProjectMutation.isPending}
                    onClick={() =>
                      updateProjectMutation.mutate({
                        projectId: project.id,
                        payload: { status: "archived" },
                      })
                    }
                  >
                    Archive
                  </Button>
                ) : null}
              </>
            ) : null}
            {isOwner ? (
              <Button
                variant="danger"
                leftIcon={<Trash2 className="h-4 w-4" />}
                isLoading={deleteProjectMutation.isPending}
                onClick={() => {
                  deleteProjectMutation.mutate(project.id, {
                    onSuccess: () => {
                      addLocalActivity("deleted project", project.name);
                      navigate("/projects");
                    },
                  });
                }}
              >
                Delete
              </Button>
            ) : null}
            {canWriteTasks ? (
              <Button
                leftIcon={<Plus className="h-4 w-4" />}
                onClick={() => setCreateTaskOpen(true)}
              >
                Add Task
              </Button>
            ) : null}
          </>
        }
      />

      {/* Overview & Task Summary */}
      <section className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="indigo">{project.key}</Badge>
              <StatusBadge status={project.status} />
              {organization ? (
                <Badge tone="neutral">{organization.name}</Badge>
              ) : null}
              {project.owner ? (
                <span className="text-xs text-slate-500">
                  Owner:{" "}
                  <strong className="text-slate-800">
                    {project.owner.full_name}
                  </strong>
                </span>
              ) : null}
            </div>

            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              <span>
                {formatDate(project.start_date)} &rarr;{" "}
                {formatDate(project.end_date)}
              </span>
            </div>
          </div>

          <ProgressBar
            value={project.progress}
            label={`Project Progress (${project.completed_task_count}/${project.task_count} completed)`}
          />
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <h2 className="text-sm font-semibold text-slate-900">
            Task Summary ({projectTasks.length})
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-lg bg-slate-50 p-2.5">
              <span className="text-slate-500">Todo</span>
              <p className="mt-0.5 text-base font-bold text-slate-900">
                {taskSummary.todo}
              </p>
            </div>
            <div className="rounded-lg bg-indigo-50/70 p-2.5">
              <span className="text-indigo-700">In Progress</span>
              <p className="mt-0.5 text-base font-bold text-indigo-900">
                {taskSummary.in_progress}
              </p>
            </div>
            <div className="rounded-lg bg-sky-50/70 p-2.5">
              <span className="text-sky-700">In Review</span>
              <p className="mt-0.5 text-base font-bold text-sky-900">
                {taskSummary.in_review}
              </p>
            </div>
            <div className="rounded-lg bg-emerald-50/70 p-2.5">
              <span className="text-emerald-700">Completed</span>
              <p className="mt-0.5 text-base font-bold text-emerald-900">
                {taskSummary.completed}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Navigation Tabs between Board, List, and Members */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setActiveTab("board")}
            className={cn(
              "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              activeTab === "board"
                ? "bg-indigo-600 text-white"
                : "text-slate-600 hover:bg-slate-100"
            )}
          >
            <Kanban className="h-3.5 w-3.5" />
            Kanban Board
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("list")}
            className={cn(
              "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              activeTab === "list"
                ? "bg-indigo-600 text-white"
                : "text-slate-600 hover:bg-slate-100"
            )}
          >
            <List className="h-3.5 w-3.5" />
            Task List ({projectTasks.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("members")}
            className={cn(
              "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors",
              activeTab === "members"
                ? "bg-indigo-600 text-white"
                : "text-slate-600 hover:bg-slate-100"
            )}
          >
            <Users className="h-3.5 w-3.5" />
            Members ({projectMembers.length})
          </button>
        </div>

        <p className="text-xs text-slate-500">
          {activeTab === "board"
            ? "Drag and drop cards or use the status selector to update PostgreSQL."
            : null}
        </p>
      </div>

      {activeTab === "members" ? (
        <ProjectMembersPanel
          projectId={project.id}
          organizationId={project.organization_id}
          canManage={canManageProject}
        />
      ) : tasksQuery.isLoading ? (
        <LoadingState message="Loading tasks for this project..." />
      ) : tasksQuery.isError ? (
        <ErrorState
          title="Could not load project tasks"
          message={
            tasksQuery.error instanceof Error
              ? tasksQuery.error.message
              : "Task query failed."
          }
          onRetry={() => void tasksQuery.refetch()}
        />
      ) : projectTasks.length === 0 ? (
        <EmptyState
          title="No tasks in this project yet"
          description="Add the first task to populate the Kanban board and track project completion."
          action={
            canWriteTasks ? (
              <Button onClick={() => setCreateTaskOpen(true)}>Add Task</Button>
            ) : undefined
          }
        />
      ) : activeTab === "board" ? (
        <ProjectKanbanBoard
          tasks={projectTasks}
          canEditTask={canEditTask}
          onStatusChange={handleTaskStatusChange}
          onEditTask={(task) => setEditingTask(task)}
        />
      ) : (
        <TaskTable
          tasks={projectTasks}
          getProjectById={() => project}
          onStatusChange={handleTaskStatusChange}
          onEdit={(task) => setEditingTask(task)}
          onDelete={(taskId) => deleteTaskMutation.mutate(taskId)}
          canEditTask={canEditTask}
          canDeleteTask={() => canManageProject}
          hideProjectColumn
        />
      )}

      <CreateTaskModal
        isOpen={createTaskOpen}
        onClose={() => setCreateTaskOpen(false)}
        defaultProjectId={project.id}
      />
      <EditProjectModal
        isOpen={editProjectOpen}
        onClose={() => setEditProjectOpen(false)}
        project={project}
      />
      <EditTaskModal
        isOpen={Boolean(editingTask)}
        onClose={() => setEditingTask(null)}
        task={editingTask}
      />
    </div>
  );
}
