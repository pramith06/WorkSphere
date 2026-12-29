import {
  Bell,
  CalendarDays,
  CheckSquare,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Settings,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useWorkspace } from "../../context/WorkspaceDataContext";
import { cn } from "../../utils/cn";
import { Avatar } from "../ui/Avatar";
import { WorkSphereLogo } from "../WorkSphereLogo";

interface SidebarProps {
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "WS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Sidebar({ isMobileOpen, onCloseMobile }: SidebarProps) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { profile, unreadNotificationsCount } = useWorkspace();

  const primaryOrg = user?.memberships[0];

  const navItems = [
    { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
    { to: "/my-tasks", label: "My Tasks", icon: CheckSquare },
    { to: "/projects", label: "Projects", icon: FolderKanban },
    ...(primaryOrg
      ? [
          {
            to: `/organizations/${primaryOrg.organization_id}/members`,
            label: "Org Members",
            icon: UserCheck,
          },
        ]
      : []),
    { to: "/teams", label: "Teams", icon: Users },
    { to: "/calendar", label: "Calendar", icon: CalendarDays },
    { to: "/notifications", label: "Notifications", icon: Bell, showBadge: true },
    { to: "/settings", label: "Settings", icon: Settings },
  ];

  const displayName = user?.full_name ?? profile.name;
  const displaySub = primaryOrg
    ? `${primaryOrg.organization_name} · ${primaryOrg.role}`
    : (user?.email ?? profile.email);

  const handleLogout = async () => {
    onCloseMobile();
    await logout();
    navigate("/login", { replace: true });
  };

  const navContent = (
    <div className="flex h-full flex-col border-r border-slate-200 bg-white">
      <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
        <NavLink to="/" onClick={onCloseMobile} className="focus:outline-none">
          <WorkSphereLogo />
        </NavLink>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="cursor-pointer rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-3 pt-4 pb-2">
        <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Workspace
        </p>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3" aria-label="Main">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onCloseMobile}
              className={({ isActive }) =>
                cn(
                  "flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-indigo-50 text-indigo-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={cn(
                        "h-4 w-4",
                        isActive ? "text-indigo-600" : "text-slate-400"
                      )}
                    />
                    <span>{item.label}</span>
                  </span>
                  {item.showBadge && unreadNotificationsCount > 0 ? (
                    <span className="rounded-full bg-indigo-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      {unreadNotificationsCount}
                    </span>
                  ) : null}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="space-y-1 border-t border-slate-200 p-3">
        <NavLink
          to="/settings"
          onClick={onCloseMobile}
          className="flex items-center gap-3 rounded-xl p-2 transition-colors hover:bg-slate-100"
        >
          <Avatar
            name={displayName}
            initials={getInitials(displayName)}
            colorClass={profile.avatarColor}
            size="md"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900">
              {displayName}
            </p>
            <p className="truncate text-xs capitalize text-slate-500">
              {displaySub}
            </p>
          </div>
        </NavLink>

        <button
          type="button"
          onClick={() => void handleLogout()}
          className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-rose-50 hover:text-rose-700"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {navContent}
      </aside>

      {isMobileOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full w-72 max-w-[85vw]">{navContent}</div>
        </div>
      ) : null}
    </>
  );
}
