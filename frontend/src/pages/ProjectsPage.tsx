import {
  Building2,
  FolderPlus,
  LayoutGrid,
  List,
  Search,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { CreateOrganizationModal } from "../features/projects/CreateOrganizationModal";
import { CreateProjectModal } from "../features/projects/CreateProjectModal";
import { ProjectCard } from "../features/projects/ProjectCard";
import {
  useOrganizationsQuery,
  useProjectsQuery,
} from "../hooks/useWorkspaceApi";
import type { ProjectStatus } from "../types/api";
import { cn } from "../utils/cn";

type StatusFilter = "all" | ProjectStatus;

const FILTER_TABS: Array<{ value: StatusFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "planned", label: "Planned" },
  { value: "on_hold", label: "On Hold" },
  { value: "completed", label: "Completed" },
  { value: "archived", label: "Archived" },
];

export function ProjectsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [selectedOrgId, setSelectedOrgId] = useState<string>("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [orgModalOpen, setOrgModalOpen] = useState(false);
  const [projectModalOpen, setProjectModalOpen] = useState(false);

  const orgsQuery = useOrganizationsQuery({ limit: 50 });
  const projectsQuery = useProjectsQuery({
    limit: 50,
    organization_id: selectedOrgId || undefined,
    status: statusFilter === "all" ? undefined : statusFilter,
    search: search.trim() || undefined,
  });

  const organizations = orgsQuery.data?.items ?? [];
  const projects = projectsQuery.data?.items ?? [];

  const canCreateProject = Boolean(
    user?.memberships.some((m) => m.role === "owner" || m.role === "admin")
  );
  const membersTargetOrgId = selectedOrgId || organizations[0]?.id;

  const orgNameMap = useMemo(
    () => new Map(organizations.map((org) => [org.id, org.name])),
    [organizations]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects"
        description="Manage organization-scoped projects backed by FastAPI and PostgreSQL."
        actions={
          <>
            {membersTargetOrgId ? (
              <Link to={`/organizations/${membersTargetOrgId}/members`}>
                <Button
                  variant="secondary"
                  leftIcon={<Users className="h-4 w-4" />}
                >
                  Manage Members
                </Button>
              </Link>
            ) : null}
            <Button
              variant="secondary"
              leftIcon={<Building2 className="h-4 w-4" />}
              onClick={() => setOrgModalOpen(true)}
            >
              New Organization
            </Button>
            {canCreateProject ? (
              <Button
                leftIcon={<FolderPlus className="h-4 w-4" />}
                onClick={() => setProjectModalOpen(true)}
              >
                Create Project
              </Button>
            ) : null}
          </>
        }
      />

      <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setStatusFilter(tab.value)}
              className={cn(
                "cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                statusFilter === tab.value
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {organizations.length > 0 ? (
            <select
              aria-label="Filter by organization"
              value={selectedOrgId}
              onChange={(e) => setSelectedOrgId(e.target.value)}
              className="h-9 cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All My Organizations</option>
              {organizations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name} ({org.current_user_role ?? "member"})
                </option>
              ))}
            </select>
          ) : null}

          <div className="relative flex-1 sm:w-56">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search projects..."
              aria-label="Search projects"
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div
            className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5"
            role="group"
            aria-label="View mode"
          >
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-label="Grid view"
              aria-pressed={viewMode === "grid"}
              className={cn(
                "cursor-pointer rounded-md p-1.5 transition-colors",
                viewMode === "grid"
                  ? "bg-white text-indigo-600 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              )}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              aria-label="List view"
              aria-pressed={viewMode === "list"}
              className={cn(
                "cursor-pointer rounded-md p-1.5 transition-colors",
                viewMode === "list"
                  ? "bg-white text-indigo-600 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              )}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {projectsQuery.isLoading ? (
        <LoadingState message="Fetching projects from backend API..." />
      ) : projectsQuery.isError ? (
        <ErrorState
          title="Unable to load projects"
          message={
            projectsQuery.error instanceof Error
              ? projectsQuery.error.message
              : "Failed to fetch projects from FastAPI."
          }
          onRetry={() => void projectsQuery.refetch()}
        />
      ) : projects.length === 0 ? (
        <EmptyState
          title={
            organizations.length === 0
              ? "Start by creating an organization"
              : "No projects found"
          }
          description={
            organizations.length === 0
              ? "Create your first organization to become its Owner, then add projects."
              : canCreateProject
                ? "Try clearing your filters or create a new project."
                : "Ask an organization Owner or Admin to create a project, or create your own organization."
          }
          action={
            organizations.length === 0 || !canCreateProject ? (
              <Button onClick={() => setOrgModalOpen(true)}>
                Create Organization
              </Button>
            ) : (
              <Button onClick={() => setProjectModalOpen(true)}>
                Create Project
              </Button>
            )
          }
        />
      ) : viewMode === "grid" ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              organizationName={orgNameMap.get(project.organization_id)}
              variant="grid"
            />
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {projects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              organizationName={orgNameMap.get(project.organization_id)}
              variant="list"
            />
          ))}
        </div>
      )}

      <CreateOrganizationModal
        isOpen={orgModalOpen}
        onClose={() => setOrgModalOpen(false)}
      />
      <CreateProjectModal
        isOpen={projectModalOpen}
        onClose={() => setProjectModalOpen(false)}
        onCreated={(id) => navigate(`/projects/${id}`)}
        onRequestCreateOrg={() => setOrgModalOpen(true)}
      />
    </div>
  );
}
