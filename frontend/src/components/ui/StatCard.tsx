import type { ReactNode } from "react";
import { cn } from "../../utils/cn";

type StatTone = "indigo" | "sky" | "emerald" | "rose";

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: ReactNode;
  tone?: StatTone;
}

const ICON_TONE_CLASSES: Record<StatTone, string> = {
  indigo: "bg-indigo-50 text-indigo-600",
  sky: "bg-sky-50 text-sky-600",
  emerald: "bg-emerald-50 text-emerald-600",
  rose: "bg-rose-50 text-rose-600",
};

export function StatCard({
  title,
  value,
  subtitle,
  icon,
  tone = "indigo",
}: StatCardProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-xs font-medium text-slate-500">{title}</p>
          <p className="text-2xl font-bold tracking-tight text-slate-900">
            {value}
          </p>
        </div>
        <div
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
            ICON_TONE_CLASSES[tone]
          )}
        >
          {icon}
        </div>
      </div>
      {subtitle ? (
        <p className="mt-3 text-xs text-slate-500">{subtitle}</p>
      ) : null}
    </div>
  );
}
