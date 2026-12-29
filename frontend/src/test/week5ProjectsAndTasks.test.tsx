import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "../context/AuthContext";
import { WorkspaceDataProvider } from "../context/WorkspaceDataContext";
import { CreateProjectModal } from "../features/projects/CreateProjectModal";
import { CreateTaskModal } from "../features/tasks/CreateTaskModal";
import { ProjectKanbanBoard } from "../features/tasks/ProjectKanbanBoard";
import { ProjectsPage } from "../pages/ProjectsPage";
import { TasksPage } from "../pages/TasksPage";
import * as authService from "../services/authService";
import * as orgService from "../services/organizationService";
import * as projectService from "../services/projectService";
import * as taskService from "../services/taskService";
import type {
  AuthResponseApi,
  OrganizationApi,
  ProjectApi,
  TaskApi,
} from "../types/api";

function makeOwnerAuth(): AuthResponseApi {
  return {
    access_token: "week5-test-token",
    token_type: "bearer",
    expires_in: 900,
    user: {
      id: "user-1",
      email: "owner@worksphere.io",
      full_name: "Aarav Mehta",
      avatar_url: null,
      is_active: true,
      is_verified: true,
      last_login_at: "2026-12-22T00:00:00Z",
      created_at: "2026-12-01T00:00:00Z",
      memberships: [
        {
          organization_id: "org-1",
          organization_name: "Acme Engineering",
          organization_slug: "acme-engineering",
          role: "owner",
          status: "active",
        },
      ],
    },
  };
}

const SAMPLE_ORG: OrganizationApi = {
  id: "org-1",
  name: "Acme Engineering",
  slug: "acme-engineering",
  description: "Main tenant",
  owner_id: "user-1",
  current_user_role: "owner",
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
};

const SAMPLE_PROJECT: ProjectApi = {
  id: "proj-1",
  organization_id: "org-1",
  team_id: null,
  name: "WorkSphere v5 Board",
  key: "WSP-5",
  description: "Kanban & task management rollout",
  status: "active",
  start_date: "2026-12-01",
  end_date: "2026-12-30",
  created_by: "user-1",
  owner: {
    id: "user-1",
    email: "owner@worksphere.io",
    full_name: "Aarav Mehta",
    avatar_url: null,
  },
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
  task_count: 2,
  completed_task_count: 1,
  progress: 50,
  member_count: 1,
  members: [
    {
      id: "user-1",
      email: "owner@worksphere.io",
      full_name: "Aarav Mehta",
      avatar_url: null,
    },
  ],
};

const SAMPLE_TASKS: TaskApi[] = [
  {
    id: "task-1",
    organization_id: "org-1",
    project_id: "proj-1",
    project_name: "WorkSphere v5 Board",
    project_key: "WSP-5",
    parent_task_id: null,
    title: "Build Kanban columns",
    description: "Four status columns",
    status: "todo",
    priority: "high",
    assignee_id: "user-1",
    assignee: {
      id: "user-1",
      email: "owner@worksphere.io",
      full_name: "Aarav Mehta",
      avatar_url: null,
    },
    reporter_id: "user-1",
    creator: {
      id: "user-1",
      email: "owner@worksphere.io",
      full_name: "Aarav Mehta",
      avatar_url: null,
    },
    position: 0,
    due_date: "2026-12-28T00:00:00Z",
    completed_at: null,
    created_at: "2026-12-10T00:00:00Z",
    updated_at: "2026-12-10T00:00:00Z",
  },
  {
    id: "task-2",
    organization_id: "org-1",
    project_id: "proj-1",
    project_name: "WorkSphere v5 Board",
    project_key: "WSP-5",
    parent_task_id: null,
    title: "Verify progress metric",
    description: null,
    status: "completed",
    priority: "medium",
    assignee_id: "user-1",
    assignee: {
      id: "user-1",
      email: "owner@worksphere.io",
      full_name: "Aarav Mehta",
      avatar_url: null,
    },
    reporter_id: "user-1",
    creator: null,
    position: 1,
    due_date: "2026-12-20T00:00:00Z",
    completed_at: "2026-12-20T00:00:00Z",
    created_at: "2026-12-09T00:00:00Z",
    updated_at: "2026-12-20T00:00:00Z",
  },
];

function renderApp(ui: React.ReactNode, initialPath = "/") {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <WorkspaceDataProvider>
          <MemoryRouter initialEntries={[initialPath]}>{ui}</MemoryRouter>
        </WorkspaceDataProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

describe("WorkSphere Week 5 Project & Task Management UI", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    document.cookie = "worksphere_csrf_token=week5-csrf; path=/";
    vi.spyOn(authService, "refreshSession").mockResolvedValue(makeOwnerAuth());
    vi.spyOn(orgService, "listOrganizations").mockResolvedValue({
      items: [SAMPLE_ORG],
      total: 1,
      page: 1,
      page_size: 50,
      total_pages: 1,
      limit: 50,
      offset: 0,
    });
    vi.spyOn(orgService, "listOrganizationMembers").mockResolvedValue([
      {
        id: "mem-1",
        organization_id: "org-1",
        user_id: "user-1",
        role: "owner",
        status: "active",
        joined_at: "2026-12-01T00:00:00Z",
        created_at: "2026-12-01T00:00:00Z",
        user: {
          id: "user-1",
          email: "owner@worksphere.io",
          full_name: "Aarav Mehta",
          avatar_url: null,
        },
      },
    ]);
  });

  it("renders project listing with progress and owner, plus error state with retry", async () => {
    const listProjectsSpy = vi
      .spyOn(projectService, "listProjects")
      .mockRejectedValueOnce(new Error("Database offline"))
      .mockRejectedValueOnce(new Error("Database offline"))
      .mockResolvedValueOnce({
        items: [SAMPLE_PROJECT],
        total: 1,
        page: 1,
        page_size: 50,
        total_pages: 1,
        limit: 50,
        offset: 0,
      });

    renderApp(
      <Routes>
        <Route path="/projects" element={<ProjectsPage />} />
      </Routes>,
      "/projects"
    );

    expect(
      await screen.findByText("Unable to load projects", {}, { timeout: 4000 })
    ).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole("button", { name: /try again/i }));

    expect(await screen.findByText("WorkSphere v5 Board")).toBeInTheDocument();
    expect(screen.getByText("50%")).toBeInTheDocument();
    expect(screen.getByText("Aarav Mehta")).toBeInTheDocument();
    expect(listProjectsSpy).toHaveBeenCalledTimes(3);
  });

  it("validates CreateProjectModal inputs including end date >= start date", async () => {
    const user = userEvent.setup();
    const createSpy = vi.spyOn(projectService, "createProject");

    renderApp(
      <CreateProjectModal isOpen onClose={() => {}} />
    );

    await screen.findByLabelText(/organization/i);
    await user.type(screen.getByLabelText(/project name/i), "A");
    await user.type(screen.getByLabelText(/project key/i), "!");
    const startInput = screen.getByLabelText(/start date/i);
    const endInput = screen.getByLabelText(/end date/i);
    await user.clear(startInput);
    await user.type(startInput, "2026-12-25");
    await user.clear(endInput);
    await user.type(endInput, "2026-12-10");

    await user.click(screen.getByRole("button", { name: /create project/i }));

    expect(
      await screen.findByText(/project name must be at least 2 characters/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/end date cannot be earlier than start date/i)
    ).toBeInTheDocument();
    expect(createSpy).not.toHaveBeenCalled();
  });

  it("validates CreateTaskModal inputs before submitting", async () => {
    const user = userEvent.setup();
    vi.spyOn(projectService, "listProjects").mockResolvedValue({
      items: [SAMPLE_PROJECT],
      total: 1,
      page: 1,
      page_size: 100,
      total_pages: 1,
      limit: 100,
      offset: 0,
    });
    const createTaskSpy = vi.spyOn(taskService, "createTask");

    renderApp(<CreateTaskModal isOpen onClose={() => {}} />);

    await screen.findByLabelText(/task title/i);
    await user.click(screen.getByRole("button", { name: /create task/i }));

    expect(
      await screen.findByText(/task title must be at least 2 characters/i)
    ).toBeInTheDocument();
    expect(createTaskSpy).not.toHaveBeenCalled();
  });

  it("renders My Tasks, supports filtering, and invokes status updates", async () => {
    const user = userEvent.setup();
    vi.spyOn(projectService, "listProjects").mockResolvedValue({
      items: [SAMPLE_PROJECT],
      total: 1,
      page: 1,
      page_size: 100,
      total_pages: 1,
      limit: 100,
      offset: 0,
    });
    const listTasksSpy = vi.spyOn(taskService, "listTasks").mockResolvedValue({
      items: SAMPLE_TASKS,
      total: 2,
      page: 1,
      page_size: 10,
      total_pages: 1,
      limit: 10,
      offset: 0,
    });
    const updateTaskSpy = vi
      .spyOn(taskService, "updateTask")
      .mockResolvedValue({ ...SAMPLE_TASKS[0], status: "in_progress" });

    renderApp(
      <Routes>
        <Route path="/my-tasks" element={<TasksPage />} />
      </Routes>,
      "/my-tasks"
    );

    expect(await screen.findByText("Build Kanban columns")).toBeInTheDocument();
    expect(screen.getByText("Verify progress metric")).toBeInTheDocument();

    // Filter by priority triggers new API call with priority=high
    await user.selectOptions(
      screen.getByLabelText(/filter by priority/i),
      "high"
    );
    await waitFor(() => {
      expect(listTasksSpy).toHaveBeenCalledWith(
        expect.objectContaining({ priority: "high", assigned_to_me: true }),
        expect.anything()
      );
    });

    // Change task status via inline selector
    await user.selectOptions(
      screen.getByLabelText(/status for build kanban columns/i),
      "in_progress"
    );
    await waitFor(() => {
      expect(updateTaskSpy).toHaveBeenCalledWith("task-1", {
        status: "in_progress",
      });
    });
  });

  it("renders Kanban board columns and persists status transitions", async () => {
    const user = userEvent.setup();
    const onStatusChange = vi.fn();

    renderApp(
      <ProjectKanbanBoard
        tasks={SAMPLE_TASKS}
        canEditTask={() => true}
        onStatusChange={onStatusChange}
        onEditTask={() => {}}
      />
    );

    expect(screen.getByLabelText("Todo column")).toBeInTheDocument();
    expect(screen.getByLabelText("In Progress column")).toBeInTheDocument();
    expect(screen.getByLabelText("In Review column")).toBeInTheDocument();
    expect(screen.getByLabelText("Completed column")).toBeInTheDocument();

    await user.selectOptions(
      screen.getByLabelText("Board status for Build Kanban columns"),
      "in_review"
    );
    expect(onStatusChange).toHaveBeenCalledWith("task-1", "in_review");
  });
});
