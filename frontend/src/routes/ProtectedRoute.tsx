import type { ReactNode } from "react";
import { Navigate, useLocation, useParams } from "react-router-dom";
import { LoadingState } from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { AccessDeniedPage } from "../pages/AccessDeniedPage";
import type { OrganizationRole } from "../types/api";

interface ProtectedRouteProps {
  children: ReactNode;
  allowedOrgRoles?: OrganizationRole[];
}

export function ProtectedRoute({
  children,
  allowedOrgRoles,
}: ProtectedRouteProps) {
  const { isAuthenticated, isLoading, getRoleForOrganization } = useAuth();
  const location = useLocation();
  const params = useParams<{ organizationId?: string }>();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-md">
          <LoadingState message="Verifying your WorkSphere session..." />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedOrgRoles && params.organizationId) {
    const role = getRoleForOrganization(params.organizationId);
    if (!role || !allowedOrgRoles.includes(role)) {
      return <AccessDeniedPage />;
    }
  }

  return <>{children}</>;
}

export function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-md">
          <LoadingState message="Checking authentication status..." />
        </div>
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
