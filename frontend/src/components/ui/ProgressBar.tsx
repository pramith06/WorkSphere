import { cn } from "../../utils/cn";

interface ProgressBarProps {
  value: number;
  label?: string;
  showPercentage?: boolean;
  toneClass?: string;
  className?: string;
}

export function ProgressBar({
  value,
  label,
  showPercentage = true,
  toneClass = "bg-indigo-600",
  className,
}: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));

  return (
    <div className={cn("space-y-1.5", className)}>
      {label || showPercentage ? (
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-slate-600">{label ?? "Progress"}</span>
          {showPercentage ? (
            <span className="font-semibold text-slate-800">{clamped}%</span>
          ) : null}
        </div>
      ) : null}
      <div
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? "Progress"}
        className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
      >
        <div
          className={cn("h-full rounded-full transition-all duration-300", toneClass)}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
