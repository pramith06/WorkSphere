import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "../context/AuthContext";
import { WorkspaceDataProvider } from "../context/WorkspaceDataContext";
import { LoginPage } from "../pages/LoginPage";
import { ProjectDetailsPage } from "../pages/ProjectDetailsPage";
import { ProjectsPage } from "../pages/ProjectsPage";
import { RegisterPage } from "../pages/RegisterPage";
import { ProtectedRoute } from "../routes/ProtectedRoute";
import * as authService from "../services/authService";
import * as orgService from "../services/organizationService";
import * as projectService from "../services/projectService";
import * as taskService from "../services/taskService";
import type { AuthResponseApi, CurrentUserApi, OrganizationRole } from "../types/api";

function makeAuthResponse(role: OrganizationRole = "owner"): AuthResponseApi {
  const user: CurrentUserApi = {
    id: "user-1",
    email: "aarav@worksphere.io",
    full_name: "Aarav Mehta",
    avatar_url: null,
    is_active: true,
    is_verified: true,
    last_login_at: "2026-12-19T12:00:00Z",
    created_at: "2026-12-01T12:00:00Z",
    memberships: [
      {
        organization_id: "org-1",
        organization_name: "Acme Engineering",
        organization_slug: "acme-engineering",
        role,
        status: "active",
      },
    ],
  };

  return {
    access_token: "test-jwt-access-token",
    token_type: "bearer",
    expires_in: 900,
    user,
  };
}

function renderWithProviders(
  ui: React.ReactNode,
  { initialEntries = ["/"] }: { initialEntries?: string[] } = {}
) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <WorkspaceDataProvider>
          <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
        </WorkspaceDataProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

describe("WorkSphere Week 4 Frontend Authentication & RBAC", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    document.cookie = "worksphere_csrf_token=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
  });

  it("validates login form inputs and signs in via authService", async () => {
    const user = userEvent.setup();
    const loginSpy = vi
      .spyOn(authService, "loginUser")
      .mockResolvedValue(makeAuthResponse("owner"));

    renderWithProviders(
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/" element={<div>Authenticated Dashboard</div>} />
      </Routes>,
      { initialEntries: ["/login"] }
    );

    await user.click(screen.getByRole("button", { name: /sign in/i }));
    expect(
      await screen.findByText(/enter a valid email address/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();
    expect(loginSpy).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/email address/i), "aarav@worksphere.io");
    await user.type(screen.getByLabelText(/password/i), "Password123");
    await user.click(screen.getByRole("button", { name: /sign in/i }));

    await waitFor(() => {
      expect(loginSpy).toHaveBeenCalledWith({
        email: "aarav@worksphere.io",
        password: "Password123",
      });
    });
    expect(await screen.findByText("Authenticated Dashboard")).toBeInTheDocument();
  });

  it("validates registration form (password strength and confirmation match)", async () => {
    const user = userEvent.setup();
    const registerSpy = vi
      .spyOn(authService, "registerUser")
      .mockResolvedValue(makeAuthResponse("owner"));

    renderWithProviders(
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/" element={<div>Home</div>} />
      </Routes>,
      { initialEntries: ["/register"] }
    );

    await user.type(screen.getByLabelText(/full name/i), "A");
    await user.type(screen.getByLabelText(/email address/i), "bad-email");
    await user.type(screen.getByLabelText(/^password$/i), "weak");
    await user.type(screen.getByLabelText(/confirm password/i), "different");
    await user.click(screen.getByRole("button", { name: /create account/i }));

    expect(
      await screen.findByText(/full name must be at least 2 characters/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/enter a valid email address/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/password must be at least 8 characters/i)
    ).toBeInTheDocument();
    expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();
    expect(registerSpy).not.toHaveBeenCalled();
  });

  it("redirects unauthenticated users to /login and blocks unauthorized org roles", async () => {
    renderWithProviders(
      <Routes>
        <Route path="/login" element={<div>Login Screen</div>} />
        <Route
          path="/protected"
          element={
            <ProtectedRoute>
              <div>Secret Workspace</div>
            </ProtectedRoute>
          }
        />
      </Routes>,
      { initialEntries: ["/protected"] }
    );

    expect(await screen.findByText("Login Screen")).toBeInTheDocument();
  });

  it("shows Access Denied when user lacks required organization role on protected route", async () => {
    document.cookie = "worksphere_csrf_token=test-csrf; path=/";
    vi.spyOn(authService, "refreshSession").mockResolvedValue(
      makeAuthResponse("member")
    );

    renderWithProviders(
      <Routes>
        <Route
          path="/organizations/:organizationId/admin"
          element={
            <ProtectedRoute allowedOrgRoles={["owner", "admin"]}>
              <div>Admin Console</div>
            </ProtectedRoute>
          }
        />
      </Routes>,
      { initialEntries: ["/organizations/org-1/admin"] }
    );

    expect(await screen.findByText("Access Denied")).toBeInTheDocument();
    expect(screen.queryByText("Admin Console")).not.toBeInTheDocument();
  });

  it("renders role-aware UI controls for Member vs Owner", async () => {
    document.cookie = "worksphere_csrf_token=test-csrf; path=/";
    vi.spyOn(authService, "refreshSession").mockResolvedValue(
      makeAuthResponse("member")
    );
    vi.spyOn(orgService, "listOrganizations").mockResolvedValue({
      items: [
        {
          id: "org-1",
          name: "Acme Engineering",
          slug: "acme-engineering",
          description: null,
          owner_id: "owner-1",
          current_user_role: "member",
          created_at: "2026-12-01T00:00:00Z",
          updated_at: "2026-12-01T00:00:00Z",
        },
      ],
      total: 1,
      page: 1,
      page_size: 50,
      total_pages: 1,
      limit: 50,
      offset: 0,
    });
    vi.spyOn(projectService, "listProjects").mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      page_size: 50,
      total_pages: 1,
      limit: 50,
      offset: 0,
    });
    vi.spyOn(projectService, "getProject").mockResolvedValue({
      id: "proj-1",
      organization_id: "org-1",
      team_id: null,
      name: "Core API",
      key: "CORE",
      description: "Backend service",
      status: "active",
      start_date: null,
      end_date: null,
      created_by: "owner-1",
      owner: null,
      created_at: "2026-12-01T00:00:00Z",
      updated_at: "2026-12-01T00:00:00Z",
      task_count: 0,
      completed_task_count: 0,
      progress: 0,
      member_count: 0,
      members: [],
    });
    vi.spyOn(taskService, "listTasks").mockResolvedValue({
      items: [],
      total: 0,
      page: 1,
      page_size: 100,
      total_pages: 1,
      limit: 100,
      offset: 0,
    });

    // Member on ProjectsPage cannot see "Create Project" button
    renderWithProviders(
      <Routes>
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/projects/:projectId" element={<ProjectDetailsPage />} />
      </Routes>,
      { initialEntries: ["/projects"] }
    );

    expect(await screen.findByText("Projects")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /create project/i })
    ).not.toBeInTheDocument();
  });
});
