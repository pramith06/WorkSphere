import { ArrowUpRight, Calendar, User } from "lucide-react";
import { Link } from "react-router-dom";
import {
  AvatarGroup,
  Badge,
  ProgressBar,
  StatusBadge,
} from "../../components/ui";
import type { ProjectApi } from "../../types/api";
import type { TeamMember } from "../../types/domain";
import { formatShortDate } from "../../utils/date";

interface ProjectCardProps {
  project: ProjectApi;
  organizationName?: string;
  variant?: "grid" | "list";
}

const AVATAR_BG_COLORS = [
  "bg-indigo-600",
  "bg-emerald-600",
  "bg-sky-600",
  "bg-violet-600",
  "bg-amber-600",
];

function toAvatarMembers(project: ProjectApi): TeamMember[] {
  return project.members.map((m, idx) => {
    const parts = m.full_name.trim().split(/\s+/).filter(Boolean);
    const initials =
      parts.length >= 2
        ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
        : m.full_name.slice(0, 2).toUpperCase();
    return {
      id: m.id,
      name: m.full_name,
      email: m.email,
      role: "Member",
      title: "",
      avatarColor: AVATAR_BG_COLORS[idx % AVATAR_BG_COLORS.length],
      initials,
    };
  });
}

export function ProjectCard({
  project,
  organizationName,
  variant = "grid",
}: ProjectCardProps) {
  const dateRangeText =
    project.start_date || project.end_date
      ? `${formatShortDate(project.start_date)} – ${formatShortDate(project.end_date)}`
      : "No schedule";
  const avatarMembers = toAvatarMembers(project);

  if (variant === "list") {
    return (
      <Link
        to={`/projects/${project.id}`}
        className="group flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition-all hover:border-indigo-300 hover:shadow-sm sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex min-w-0 flex-1 items-start gap-3.5">
          <span
            className="mt-1 h-9 w-1.5 shrink-0 rounded-full bg-indigo-600"
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-600">
                {project.key}
              </span>
              <h3 className="truncate text-sm font-semibold text-slate-900 group-hover:text-indigo-600">
                {project.name}
              </h3>
              <StatusBadge status={project.status} />
            </div>
            <p className="mt-1 line-clamp-1 text-xs text-slate-600">
              {project.description ?? "No project description provided."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-5 sm:shrink-0">
          {project.owner ? (
            <span className="inline-flex items-center gap-1 text-xs text-slate-500">
              <User className="h-3.5 w-3.5 text-slate-400" />
              {project.owner.full_name}
            </span>
          ) : null}
          <div className="w-32">
            <ProgressBar value={project.progress} />
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            <span>{dateRangeText}</span>
          </div>
          {avatarMembers.length > 0 ? (
            <AvatarGroup members={avatarMembers} max={3} />
          ) : null}
          <ArrowUpRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-indigo-600" />
        </div>
      </Link>
    );
  }

  return (
    <Link
      to={`/projects/${project.id}`}
      className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:border-indigo-300 hover:shadow-sm"
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 rounded-full bg-indigo-600"
              aria-hidden="true"
            />
            <span className="font-mono text-[11px] font-medium text-slate-500">
              {project.key}
            </span>
          </div>
          <StatusBadge status={project.status} />
        </div>

        <h3 className="mt-3 text-base font-semibold text-slate-900 group-hover:text-indigo-600">
          {project.name}
        </h3>
        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
          {project.description ?? "No project description provided."}
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          {project.owner ? (
            <span className="inline-flex items-center gap-1">
              <User className="h-3.5 w-3.5 text-slate-400" />
              {project.owner.full_name}
            </span>
          ) : null}
          {organizationName ? (
            <Badge tone="neutral">{organizationName}</Badge>
          ) : null}
        </div>
      </div>

      <div className="mt-5 space-y-4">
        <ProgressBar
          value={project.progress}
          label={`${project.completed_task_count}/${project.task_count} tasks`}
        />

        <div className="flex items-center justify-between border-t border-slate-100 pt-3.5">
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <Calendar className="h-3.5 w-3.5 text-slate-400" />
            <span>{dateRangeText}</span>
          </div>
          {avatarMembers.length > 0 ? (
            <AvatarGroup members={avatarMembers} max={3} />
          ) : null}
        </div>
      </div>
    </Link>
  );
}
