import { useQueryClient } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  getCookieValue,
  CSRF_COOKIE_NAME,
  registerRefreshHandler,
  setAccessToken,
} from "../services/apiClient";
import {
  fetchCurrentUser,
  loginUser,
  logoutUser,
  refreshSession,
  registerUser,
} from "../services/authService";
import type {
  AuthResponseApi,
  CurrentUserApi,
  LoginPayload,
  OrganizationRole,
  RegisterPayload,
} from "../types/api";

export interface AuthContextValue {
  user: CurrentUserApi | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (payload: LoginPayload) => Promise<AuthResponseApi>;
  register: (payload: RegisterPayload) => Promise<AuthResponseApi>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  getRoleForOrganization: (
    organizationId: string | null | undefined
  ) => OrganizationRole | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<CurrentUserApi | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const applyAuthSession = useCallback((auth: AuthResponseApi) => {
    setAccessToken(auth.access_token);
    setUser(auth.user);
  }, []);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  const handleSilentRefresh = useCallback(async (): Promise<string | null> => {
    // Only attempt cookie refresh if CSRF cookie indicates an active browser session.
    if (!getCookieValue(CSRF_COOKIE_NAME)) {
      return null;
    }
    try {
      const auth = await refreshSession();
      applyAuthSession(auth);
      return auth.access_token;
    } catch {
      clearSession();
      return null;
    }
  }, [applyAuthSession, clearSession]);

  useEffect(() => {
    registerRefreshHandler(handleSilentRefresh);
    return () => registerRefreshHandler(null);
  }, [handleSilentRefresh]);

  useEffect(() => {
    let active = true;

    async function bootstrapSession() {
      try {
        await handleSilentRefresh();
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void bootstrapSession();
    return () => {
      active = false;
    };
  }, [handleSilentRefresh]);

  const login = useCallback(
    async (payload: LoginPayload): Promise<AuthResponseApi> => {
      const auth = await loginUser(payload);
      queryClient.clear();
      applyAuthSession(auth);
      return auth;
    },
    [applyAuthSession, queryClient]
  );

  const register = useCallback(
    async (payload: RegisterPayload): Promise<AuthResponseApi> => {
      const auth = await registerUser(payload);
      queryClient.clear();
      applyAuthSession(auth);
      return auth;
    },
    [applyAuthSession, queryClient]
  );

  const logout = useCallback(async () => {
    try {
      await logoutUser();
    } catch {
      // Clear local session even if backend is temporarily unreachable.
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const refreshUser = useCallback(async () => {
    try {
      const current = await fetchCurrentUser();
      setUser(current);
    } catch {
      // Ignore silent profile refresh errors; 401 handler handles expiry.
    }
  }, []);

  const getRoleForOrganization = useCallback(
    (organizationId: string | null | undefined): OrganizationRole | null => {
      if (!user || !organizationId) return null;
      const match = user.memberships.find(
        (m) => m.organization_id === organizationId && m.status === "active"
      );
      return match ? match.role : null;
    },
    [user]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      login,
      register,
      logout,
      refreshUser,
      getRoleForOrganization,
    }),
    [
      user,
      isLoading,
      login,
      register,
      logout,
      refreshUser,
      getRoleForOrganization,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
