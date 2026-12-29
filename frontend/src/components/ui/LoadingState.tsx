interface LoadingStateProps {
  message?: string;
}

export function LoadingState({
  message = "Loading workspace data...",
}: LoadingStateProps) {
  return (
    <div
      className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-12 text-center"
      role="status"
      aria-live="polite"
    >
      <span
        className="h-7 w-7 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent"
        aria-hidden="true"
      />
      <p className="mt-3 text-sm font-medium text-slate-600">{message}</p>
    </div>
  );
}
