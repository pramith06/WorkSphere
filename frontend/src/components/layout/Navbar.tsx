import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  Search,
  Settings,
  User,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useWorkspace } from "../../context/WorkspaceDataContext";
import { useProjectsQuery, useTasksQuery } from "../../hooks/useWorkspaceApi";
import { Avatar } from "../ui/Avatar";

interface NavbarProps {
  onOpenMobileMenu: () => void;
}

interface RouteMeta {
  title: string;
  breadcrumb?: string;
}

function getRouteMeta(
  pathname: string,
  getProjectName: (id: string) => string | undefined
): RouteMeta {
  if (pathname === "/") return { title: "Overview" };
  if (pathname === "/my-tasks" || pathname === "/tasks") {
    return { title: "My Tasks" };
  }
  if (pathname === "/projects") return { title: "Projects" };
  if (pathname.startsWith("/projects/")) {
    const projectId = pathname.replace("/projects/", "").split("/")[0];
    const name = getProjectName(projectId);
    return {
      title: name ?? "Project Details",
      breadcrumb: "Projects",
    };
  }
  if (pathname.startsWith("/organizations/") && pathname.endsWith("/members")) {
    return {
      title: "Members",
      breadcrumb: "Organization",
    };
  }
  if (pathname === "/teams") return { title: "Teams" };
  if (pathname === "/calendar") return { title: "Calendar" };
  if (pathname === "/notifications") return { title: "Notifications" };
  if (pathname === "/settings") return { title: "Settings" };
  return { title: "WorkSphere" };
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "WS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Navbar({ onOpenMobileMenu }: NavbarProps) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { profile, unreadNotificationsCount } = useWorkspace();

  const projectsQuery = useProjectsQuery({ limit: 50 });
  const tasksQuery = useTasksQuery({ limit: 100 });

  const projects = projectsQuery.data?.items ?? [];
  const tasks = tasksQuery.data?.items ?? [];

  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  const meta = getRouteMeta(
    pathname,
    (id) => projects.find((p) => p.id === id)?.name
  );

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(event.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { projects: [], tasks: [] };

    return {
      projects: projects
        .filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.key.toLowerCase().includes(q)
        )
        .slice(0, 3),
      tasks: tasks
        .filter((t) => t.title.toLowerCase().includes(q))
        .slice(0, 4),
    };
  }, [projects, searchQuery, tasks]);

  const hasResults =
    searchResults.projects.length > 0 || searchResults.tasks.length > 0;

  const displayName = user?.full_name ?? profile.name;
  const displayEmail = user?.email ?? profile.email;

  const handleLogout = async () => {
    setProfileMenuOpen(false);
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="cursor-pointer rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="min-w-0">
            {meta.breadcrumb ? (
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Link to="/projects" className="hover:text-indigo-600">
                  {meta.breadcrumb}
                </Link>
                <span>/</span>
                <span className="truncate text-slate-700">{meta.title}</span>
              </div>
            ) : null}
            <h2 className="truncate text-base font-semibold text-slate-900">
              {meta.title}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          <div className="relative hidden w-64 sm:block md:w-72">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 150)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Quick search projects & tasks..."
              aria-label="Quick search projects and tasks"
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 transition-colors focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />

            {searchFocused && searchQuery.trim().length > 0 ? (
              <div className="absolute right-0 left-0 z-30 mt-1.5 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
                {!hasResults ? (
                  <p className="px-3.5 py-3 text-xs text-slate-500">
                    No matching projects or tasks found.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 py-1">
                    {searchResults.projects.map((proj) => (
                      <button
                        key={proj.id}
                        type="button"
                        onMouseDown={() => {
                          setSearchQuery("");
                          navigate(`/projects/${proj.id}`);
                        }}
                        className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2 text-left text-xs hover:bg-slate-50"
                      >
                        <span className="truncate font-medium text-slate-800">
                          {proj.name}
                        </span>
                        <span className="ml-2 shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600">
                          Project
                        </span>
                      </button>
                    ))}
                    {searchResults.tasks.map((task) => (
                      <button
                        key={task.id}
                        type="button"
                        onMouseDown={() => {
                          setSearchQuery("");
                          navigate(`/my-tasks?q=${encodeURIComponent(task.title)}`);
                        }}
                        className="flex w-full cursor-pointer items-center justify-between px-3.5 py-2 text-left text-xs hover:bg-slate-50"
                      >
                        <span className="truncate text-slate-700">
                          {task.title}
                        </span>
                        <span className="ml-2 shrink-0 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-medium text-indigo-600">
                          Task
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : null}
          </div>

          <Link
            to="/notifications"
            aria-label={`Notifications (${unreadNotificationsCount} unread)`}
            className="relative rounded-lg p-2 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <Bell className="h-5 w-5" />
            {unreadNotificationsCount > 0 ? (
              <span className="absolute top-1.5 right-1.5 flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-indigo-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-indigo-600" />
              </span>
            ) : null}
          </Link>

          <div className="relative" ref={profileMenuRef}>
            <button
              type="button"
              onClick={() => setProfileMenuOpen((open) => !open)}
              aria-expanded={profileMenuOpen}
              aria-haspopup="menu"
              className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-2 py-1 transition-colors hover:bg-slate-50"
            >
              <Avatar
                name={displayName}
                initials={getInitials(displayName)}
                colorClass={profile.avatarColor}
                size="sm"
              />
              <span className="hidden text-xs font-medium text-slate-700 md:inline">
                {displayName}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </button>

            {profileMenuOpen ? (
              <div
                role="menu"
                className="absolute right-0 z-30 mt-2 w-56 rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg"
              >
                <div className="border-b border-slate-100 px-3.5 py-2">
                  <p className="truncate text-xs font-semibold text-slate-900">
                    {displayName}
                  </p>
                  <p className="truncate text-[11px] text-slate-500">
                    {displayEmail}
                  </p>
                </div>
                <Link
                  to="/my-tasks"
                  role="menuitem"
                  onClick={() => setProfileMenuOpen(false)}
                  className="flex items-center gap-2 px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50"
                >
                  <User className="h-3.5 w-3.5 text-slate-400" />
                  My Tasks
                </Link>
                <Link
                  to="/settings"
                  role="menuitem"
                  onClick={() => setProfileMenuOpen(false)}
                  className="flex items-center gap-2 px-3.5 py-2 text-xs text-slate-700 hover:bg-slate-50"
                >
                  <Settings className="h-3.5 w-3.5 text-slate-400" />
                  Profile &amp; Settings
                </Link>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void handleLogout()}
                  className="flex w-full cursor-pointer items-center gap-2 border-t border-slate-100 px-3.5 py-2 text-left text-xs text-rose-600 hover:bg-rose-50"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign out
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );
}
