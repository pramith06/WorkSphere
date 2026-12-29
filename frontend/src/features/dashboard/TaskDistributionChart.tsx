import type { TaskApi, TaskStatus } from "../../types/api";
import { TASK_STATUS_LABEL } from "../../utils/taskHelpers";

interface TaskDistributionChartProps {
  tasks: TaskApi[];
}

const SEGMENTS: Array<{
  status: TaskStatus;
  barClass: string;
  dotClass: string;
}> = [
  { status: "completed", barClass: "bg-emerald-500", dotClass: "bg-emerald-500" },
  { status: "in_review", barClass: "bg-sky-500", dotClass: "bg-sky-500" },
  { status: "in_progress", barClass: "bg-indigo-600", dotClass: "bg-indigo-600" },
  { status: "todo", barClass: "bg-slate-300", dotClass: "bg-slate-300" },
];

export function TaskDistributionChart({ tasks }: TaskDistributionChartProps) {
  const total = tasks.length;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Task Status Breakdown
          </h3>
          <p className="text-xs text-slate-500">
            Distribution across {total} tasks from API
          </p>
        </div>
      </div>

      <div className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
        {total === 0
          ? null
          : SEGMENTS.map((segment) => {
              const count = tasks.filter(
                (t) => t.status === segment.status
              ).length;
              if (count === 0) return null;
              const widthPct = (count / total) * 100;
              return (
                <div
                  key={segment.status}
                  style={{ width: `${widthPct}%` }}
                  className={`${segment.barClass} transition-all duration-300`}
                  title={`${TASK_STATUS_LABEL[segment.status]}: ${count}`}
                />
              );
            })}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {SEGMENTS.map((segment) => {
          const count = tasks.filter((t) => t.status === segment.status).length;
          const pct = total > 0 ? Math.round((count / total) * 100) : 0;
          return (
            <div
              key={segment.status}
              className="rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2"
            >
              <div className="flex items-center gap-1.5 text-xs text-slate-600">
                <span className={`h-2 w-2 rounded-full ${segment.dotClass}`} />
                <span>{TASK_STATUS_LABEL[segment.status]}</span>
              </div>
              <p className="mt-1 text-base font-bold text-slate-900">
                {count}{" "}
                <span className="text-xs font-normal text-slate-500">
                  ({pct}%)
                </span>
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
