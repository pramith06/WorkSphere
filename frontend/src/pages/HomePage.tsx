import { useCallback, useEffect, useState } from "react";
import { StatusBadge } from "../components/StatusBadge";
import { API_BASE_URL } from "../services/apiClient";
import { fetchHealthStatus } from "../services/healthService";
import type { HealthResponse } from "../types/health";

type ConnectionState = "loading" | "connected" | "degraded" | "error";

export function HomePage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [state, setState] = useState<ConnectionState>("loading");

  const checkHealth = useCallback(async (signal?: AbortSignal) => {
    setState("loading");
    setErrorMessage(null);

    try {
      const result = await fetchHealthStatus(signal);
      setHealth(result);
      setState(result.status === "ok" ? "connected" : "degraded");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return;
      }
      setHealth(null);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Unable to reach the WorkSphere backend API."
      );
      setState("error");
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void checkHealth(controller.signal);
    return () => controller.abort();
  }, [checkHealth]);

  const badge = (() => {
    switch (state) {
      case "loading":
        return <StatusBadge label="Checking connection..." tone="neutral" />;
      case "connected":
        return <StatusBadge label="Backend & DB Connected" tone="success" />;
      case "degraded":
        return <StatusBadge label="Backend Up · DB Disconnected" tone="warning" />;
      case "error":
        return <StatusBadge label="Backend Unreachable" tone="error" />;
    }
  })();

  return (
    <div className="space-y-8">
      <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              Platform Foundation
            </p>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900">
              WorkSphere
            </h1>
            <p className="text-sm leading-relaxed text-slate-600 sm:text-base">
              AI-powered project management and team collaboration platform for
              multi-tenant organizations. Plan projects, manage Kanban tasks,
              track activity in real time, and review structured AI insights.
            </p>
          </div>
          <div className="shrink-0">{badge}</div>
        </div>
      </section>

      <section className="grid gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-base font-semibold text-slate-900">
              Backend Connection Status
            </h2>
            <button
              type="button"
              onClick={() => void checkHealth()}
              disabled={state === "loading"}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {state === "loading" ? "Checking..." : "Refresh"}
            </button>
          </div>

          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Endpoint</dt>
              <dd className="font-mono text-xs text-slate-800">
                {API_BASE_URL}/health
              </dd>
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">Service</dt>
              <dd className="font-medium text-slate-800">
                {health?.service ?? "—"}
              </dd>
            </div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <dt className="text-slate-500">PostgreSQL</dt>
              <dd className="font-medium text-slate-800">
                {health ? health.database.status : "unavailable"}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-slate-500">Environment</dt>
              <dd className="font-medium text-slate-800">
                {health ? `${health.environment} (v${health.version})` : "—"}
              </dd>
            </div>
          </dl>

          {health && !health.database.connected && (
            <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              {health.database.detail}
            </p>
          )}

          {errorMessage && (
            <p className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {errorMessage}. Ensure FastAPI is running on {API_BASE_URL}.
            </p>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">
            Week 1 Architecture Scope
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            This initial shell verifies end-to-end connectivity across the React
            frontend, FastAPI <code className="font-mono text-xs">/api/v1</code>{" "}
            router, and PostgreSQL schema.
          </p>
          <ul className="mt-4 space-y-2 text-sm text-slate-700">
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" />
              React 19 + TypeScript + Vite + Tailwind CSS v4
            </li>
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" />
              FastAPI modular layered backend with Pydantic Settings
            </li>
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" />
              12-entity PostgreSQL schema &amp; SQLAlchemy 2.0 ORM models
            </li>
            <li className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" />
              Docker Compose PostgreSQL &amp; Alembic migration setup
            </li>
          </ul>
        </div>
      </section>
    </div>
  );
}
