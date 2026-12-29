import { RefreshCw, Server } from "lucide-react";
import { Button, StatusBadge } from "../../components/ui";
import { useHealthQuery } from "../../hooks/useHealthQuery";
import { API_BASE_URL } from "../../services/apiClient";

export function SystemHealthBanner() {
  const { data, isLoading, isError, error, refetch, isFetching } =
    useHealthQuery();

  const badge = (() => {
    if (isLoading) {
      return <StatusBadge label="Checking API..." tone="neutral" />;
    }
    if (isError) {
      return <StatusBadge label="Backend Unreachable" tone="error" />;
    }
    if (data?.status === "ok") {
      return <StatusBadge label="Backend & DB Connected" tone="success" />;
    }
    return <StatusBadge label="Backend Up · DB Disconnected" tone="warning" />;
  })();

  return (
    <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-xs sm:flex-row sm:items-center">
      <div className="flex items-start gap-3 sm:items-center">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
          <Server className="h-4 w-4" />
        </div>
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-900">
              Live API Health ({API_BASE_URL}/health)
            </span>
            {badge}
          </div>
          <p className="text-xs text-slate-500">
            {isError
              ? error instanceof Error
                ? error.message
                : "Could not reach FastAPI server."
              : data
                ? `${data.service} v${data.version} · ${data.database.detail}`
                : "Connecting to FastAPI backend via TanStack Query..."}
          </p>
        </div>
      </div>

      <Button
        variant="secondary"
        size="sm"
        leftIcon={
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin" : ""}`} />
        }
        onClick={() => void refetch()}
        disabled={isFetching}
      >
        Refresh
      </Button>
    </div>
  );
}
