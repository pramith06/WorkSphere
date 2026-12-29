import type {
  AuthResponseApi,
  CurrentUserApi,
  LoginPayload,
  RegisterPayload,
} from "../types/api";
import { apiGet, apiPost } from "./apiClient";

export async function registerUser(
  payload: RegisterPayload
): Promise<AuthResponseApi> {
  return apiPost<AuthResponseApi, RegisterPayload>("/auth/register", payload, {
    skipAuthRefresh: true,
  });
}

export async function loginUser(
  payload: LoginPayload
): Promise<AuthResponseApi> {
  return apiPost<AuthResponseApi, LoginPayload>("/auth/login", payload, {
    skipAuthRefresh: true,
  });
}

export async function refreshSession(): Promise<AuthResponseApi> {
  return apiPost<AuthResponseApi, Record<string, never>>(
    "/auth/refresh",
    {},
    {
      skipAuthRefresh: true,
      includeCsrfHeader: true,
    }
  );
}

export async function logoutUser(): Promise<{ message: string }> {
  return apiPost<{ message: string }, Record<string, never>>(
    "/auth/logout",
    {},
    {
      skipAuthRefresh: true,
      includeCsrfHeader: true,
    }
  );
}

export async function fetchCurrentUser(
  signal?: AbortSignal
): Promise<CurrentUserApi> {
  return apiGet<CurrentUserApi>("/auth/me", signal);
}
