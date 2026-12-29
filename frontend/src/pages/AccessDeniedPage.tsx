import { ShieldAlert } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "../components/ui";

interface AccessDeniedPageProps {
  message?: string;
}

export function AccessDeniedPage({
  message = "You do not have the required organization role to view or manage this resource.",
}: AccessDeniedPageProps) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <div className="max-w-md rounded-2xl border border-rose-200 bg-white p-8 text-center shadow-xs">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="mt-4 text-xl font-bold text-slate-900">Access Denied</h1>
        <p className="mt-2 text-sm text-slate-600">{message}</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/">
            <Button variant="secondary">Back to Overview</Button>
          </Link>
          <Link to="/projects">
            <Button>View Projects</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
