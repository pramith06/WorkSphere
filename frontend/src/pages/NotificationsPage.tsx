import {
  Bell,
  CheckCheck,
  CheckCircle2,
  Clock,
  FolderPlus,
  UserCheck,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Button, EmptyState, PageHeader } from "../components/ui";
import { useWorkspace } from "../context/WorkspaceDataContext";
import type { NotificationType } from "../types/domain";
import { cn } from "../utils/cn";

const NOTIFICATION_META: Record<
  NotificationType,
  { icon: typeof Bell; toneClass: string; label: string }
> = {
  task_assigned: {
    icon: UserCheck,
    toneClass: "bg-indigo-50 text-indigo-600",
    label: "Task Assigned",
  },
  task_completed: {
    icon: CheckCircle2,
    toneClass: "bg-emerald-50 text-emerald-600",
    label: "Completed",
  },
  project_created: {
    icon: FolderPlus,
    toneClass: "bg-sky-50 text-sky-600",
    label: "Project Created",
  },
  upcoming_deadline: {
    icon: Clock,
    toneClass: "bg-amber-50 text-amber-600",
    label: "Upcoming Deadline",
  },
};

export function NotificationsPage() {
  const {
    notifications,
    unreadNotificationsCount,
    markNotificationRead,
    markAllNotificationsRead,
  } = useWorkspace();

  const [filter, setFilter] = useState<"all" | "unread">("all");

  const visibleNotifications = useMemo(() => {
    if (filter === "unread") {
      return notifications.filter((n) => !n.read);
    }
    return notifications;
  }, [filter, notifications]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Mock workspace alerts for task assignments, completions, project creation, and deadlines."
        actions={
          <Button
            variant="secondary"
            leftIcon={<CheckCheck className="h-4 w-4" />}
            onClick={markAllNotificationsRead}
            disabled={unreadNotificationsCount === 0}
          >
            Mark all as read
          </Button>
        }
      />

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setFilter("all")}
          className={cn(
            "cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
            filter === "all"
              ? "bg-indigo-600 text-white"
              : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
          )}
        >
          All ({notifications.length})
        </button>
        <button
          type="button"
          onClick={() => setFilter("unread")}
          className={cn(
            "cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
            filter === "unread"
              ? "bg-indigo-600 text-white"
              : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
          )}
        >
          Unread ({unreadNotificationsCount})
        </button>
      </div>

      {visibleNotifications.length === 0 ? (
        <EmptyState
          title="You're all caught up"
          description="No unread notifications remain in your mock inbox."
        />
      ) : (
        <ul className="space-y-3">
          {visibleNotifications.map((item) => {
            const meta = NOTIFICATION_META[item.type];
            const Icon = meta.icon;

            return (
              <li
                key={item.id}
                className={cn(
                  "flex flex-col justify-between gap-4 rounded-xl border p-4 shadow-xs transition-colors sm:flex-row sm:items-center",
                  item.read
                    ? "border-slate-200 bg-white"
                    : "border-indigo-200 bg-indigo-50/30"
                )}
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
                      meta.toneClass
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold text-slate-900">
                        {item.title}
                      </h3>
                      <Badge tone={item.read ? "neutral" : "indigo"}>
                        {meta.label}
                      </Badge>
                      {!item.read ? (
                        <span className="h-2 w-2 rounded-full bg-indigo-600" />
                      ) : null}
                    </div>
                    <p className="text-xs leading-relaxed text-slate-600">
                      {item.message}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {item.timestamp}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2 pl-13 sm:pl-0">
                  {item.projectId ? (
                    <Link to={`/projects/${item.projectId}`}>
                      <Button variant="secondary" size="sm">
                        Open Project
                      </Button>
                    </Link>
                  ) : null}
                  {!item.read ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => markNotificationRead(item.id)}
                    >
                      Mark read
                    </Button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
