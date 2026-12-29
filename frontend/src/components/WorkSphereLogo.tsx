interface WorkSphereLogoProps {
  className?: string;
}

export function WorkSphereLogo({ className = "h-8 w-8" }: WorkSphereLogoProps) {
  return (
    <div className="flex items-center gap-2.5">
      <div
        className={`flex items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm ${className}`}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-5 w-5"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M3.6 9h16.8" />
          <path d="M3.6 15h16.8" />
          <path d="M12 3a13.5 13.5 0 0 0 0 18" />
          <path d="M12 3a13.5 13.5 0 0 1 0 18" />
        </svg>
      </div>
      <div className="flex flex-col leading-none">
        <span className="text-base font-semibold tracking-tight text-slate-900">
          WorkSphere
        </span>
        <span className="text-[11px] font-medium text-slate-500">
          AI Workspace
        </span>
      </div>
    </div>
  );
}
