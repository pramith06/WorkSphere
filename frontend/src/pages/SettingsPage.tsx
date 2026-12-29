import { zodResolver } from "@hookform/resolvers/zod";
import { Check } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { z } from "zod";
import {
  Avatar,
  Badge,
  Button,
  ErrorState,
  LoadingState,
  PageHeader,
  Select,
  StatusBadge,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useWorkspace } from "../context/WorkspaceDataContext";
import { useHealthQuery } from "../hooks/useHealthQuery";
import { cn } from "../utils/cn";
import { formatDate } from "../utils/date";

const appearanceSchema = z.object({
  avatarColor: z.string().min(1),
  appearance: z.enum(["light", "soft_gray"]),
  density: z.enum(["comfortable", "compact"]),
  emailDigest: z.boolean(),
});

type AppearanceFormValues = z.infer<typeof appearanceSchema>;

const AVATAR_COLORS = [
  { value: "bg-indigo-600", label: "Indigo" },
  { value: "bg-emerald-600", label: "Emerald" },
  { value: "bg-sky-600", label: "Sky" },
  { value: "bg-violet-600", label: "Violet" },
  { value: "bg-amber-600", label: "Amber" },
  { value: "bg-rose-600", label: "Rose" },
];

function computeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "WS";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function SettingsPage() {
  const { user } = useAuth();
  const { profile, updateProfile } = useWorkspace();
  const [savedNotice, setSavedNotice] = useState(false);

  const {
    data: healthData,
    isLoading: healthLoading,
    isError: healthError,
    error: healthErrorObj,
    refetch: refetchHealth,
  } = useHealthQuery();

  const { register, handleSubmit, watch, setValue } =
    useForm<AppearanceFormValues>({
      resolver: zodResolver(appearanceSchema),
      defaultValues: {
        avatarColor: profile.avatarColor,
        appearance: profile.appearance,
        density: profile.density,
        emailDigest: profile.emailDigest,
      },
    });

  const previewColor = watch("avatarColor");
  const displayName = user?.full_name ?? profile.name;

  const onSubmit = (values: AppearanceFormValues) => {
    updateProfile({
      ...profile,
      ...values,
      name: displayName,
      email: user?.email ?? profile.email,
      initials: computeInitials(displayName),
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profile & Settings"
        description="Authenticated account identity from /api/v1/auth/me and local workspace appearance preferences."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Authenticated Account Details */}
          <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center">
              <Avatar
                name={displayName}
                initials={computeInitials(displayName)}
                colorClass={previewColor}
                size="lg"
              />
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-slate-900">
                    {displayName}
                  </h2>
                  <Badge tone="success">Authenticated</Badge>
                </div>
                <p className="text-xs text-slate-500">
                  {user?.email ?? profile.email}
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  {AVATAR_COLORS.map((color) => (
                    <button
                      key={color.value}
                      type="button"
                      aria-label={`Select ${color.label} avatar color`}
                      onClick={() => setValue("avatarColor", color.value)}
                      className={cn(
                        "h-6 w-6 cursor-pointer rounded-full transition-transform",
                        color.value,
                        previewColor === color.value
                          ? "scale-110 ring-2 ring-indigo-600 ring-offset-2"
                          : "opacity-80 hover:opacity-100"
                      )}
                    />
                  ))}
                </div>
              </div>
            </div>

            <dl className="mt-4 grid gap-3 text-xs sm:grid-cols-2">
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-slate-500">Account Created</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {user ? formatDate(user.created_at) : "—"}
                </dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <dt className="text-slate-500">Last Login</dt>
                <dd className="mt-0.5 font-medium text-slate-900">
                  {user?.last_login_at ? formatDate(user.last_login_at) : "Current session"}
                </dd>
              </div>
            </dl>

            <div className="mt-5 border-t border-slate-100 pt-4">
              <h3 className="text-sm font-semibold text-slate-900">
                Organization Memberships ({user?.memberships.length ?? 0})
              </h3>
              {user && user.memberships.length > 0 ? (
                <ul className="mt-2.5 space-y-2">
                  {user.memberships.map((m) => (
                    <li
                      key={m.organization_id}
                      className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-xs"
                    >
                      <Link
                        to={`/organizations/${m.organization_id}/members`}
                        className="font-medium text-slate-800 hover:text-indigo-600"
                      >
                        {m.organization_name}
                      </Link>
                      <Badge tone={m.role === "owner" ? "indigo" : "neutral"}>
                        <span className="capitalize">{m.role}</span>
                      </Badge>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-slate-500">
                  You do not belong to any organization yet. Create one from Projects.
                </p>
              )}
            </div>
          </section>

          {/* Local Appearance Preferences */}
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
            noValidate
          >
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Workspace Appearance Preferences
              </h3>
              <p className="text-xs text-slate-500">
                UI-only session preferences.
              </p>
              <div className="mt-3 grid gap-4 sm:grid-cols-2">
                <Select
                  label="Workspace Surface"
                  options={[
                    { value: "light", label: "Light (Default)" },
                    { value: "soft_gray", label: "Soft Slate" },
                  ]}
                  {...register("appearance")}
                />
                <Select
                  label="Layout Density"
                  options={[
                    { value: "comfortable", label: "Comfortable" },
                    { value: "compact", label: "Compact" },
                  ]}
                  {...register("density")}
                />
              </div>

              <label className="mt-4 flex cursor-pointer items-center gap-2.5 text-xs text-slate-700">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  {...register("emailDigest")}
                />
                <span>Preview daily deadline digest preference (UI only)</span>
              </label>
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 pt-4">
              <div className="text-xs text-emerald-700">
                {savedNotice ? (
                  <span className="inline-flex items-center gap-1 font-medium">
                    <Check className="h-4 w-4" />
                    Preferences saved in local session state.
                  </span>
                ) : null}
              </div>
              <Button type="submit">Save Preferences</Button>
            </div>
          </form>
        </div>

        {/* Week 1 Backend Connectivity Panel */}
        <aside className="space-y-4 self-start rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">
            Backend API Connectivity
          </h2>
          <p className="text-xs text-slate-500">
            Live status from <code className="font-mono">/api/v1/health</code> via TanStack Query.
          </p>

          {healthLoading ? (
            <LoadingState message="Checking FastAPI backend..." />
          ) : healthError ? (
            <ErrorState
              title="Backend Unreachable"
              message={
                healthErrorObj instanceof Error
                  ? healthErrorObj.message
                  : "Unable to reach FastAPI server."
              }
              onRetry={() => void refetchHealth()}
            />
          ) : healthData ? (
            <dl className="space-y-3 text-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-500">API Status</dt>
                <dd>
                  <StatusBadge
                    label={healthData.status === "ok" ? "Healthy" : "Degraded"}
                    tone={healthData.status === "ok" ? "success" : "warning"}
                  />
                </dd>
              </div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Service</dt>
                <dd className="font-medium text-slate-800">
                  {healthData.service}
                </dd>
              </div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-500">Version</dt>
                <dd className="font-mono text-slate-800">
                  {healthData.version}
                </dd>
              </div>
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <dt className="text-slate-500">PostgreSQL</dt>
                <dd>
                  <StatusBadge
                    label={healthData.database.status}
                    tone={healthData.database.connected ? "success" : "error"}
                  />
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Detail</dt>
                <dd className="mt-1 rounded-lg bg-slate-50 p-2 font-mono text-[11px] text-slate-600">
                  {healthData.database.detail}
                </dd>
              </div>
            </dl>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
