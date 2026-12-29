function resolveDefaultApiBaseUrl(): string {
  if (typeof window !== "undefined" && window.location.hostname === "127.0.0.1") {
    return "http://127.0.0.1:8000/api/v1";
  }
  return "http://localhost:8000/api/v1";
}

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, "") ||
  resolveDefaultApiBaseUrl();

export const CSRF_COOKIE_NAME = "worksphere_csrf_token";

// In-memory access token storage (never stored in localStorage).
let accessTokenMemory: string | null = null;
let refreshSessionHandler: (() => Promise<string | null>) | null = null;
let inFlightRefresh: Promise<string | null> | null = null;

export function setAccessToken(token: string | null): void {
  accessTokenMemory = token;
}

export function getAccessToken(): string | null {
  return accessTokenMemory;
}

export function registerRefreshHandler(
  handler: (() => Promise<string | null>) | null
): void {
  refreshSessionHandler = handler;
}

export function getCookieValue(name: string): string | null {
  if (typeof document === "undefined") return null;
  const cookies = document.cookie ? document.cookie.split("; ") : [];
  for (const item of cookies) {
    const eqIdx = item.indexOf("=");
    if (eqIdx === -1) continue;
    const key = decodeURIComponent(item.slice(0, eqIdx));
    if (key === name) {
      return decodeURIComponent(item.slice(eqIdx + 1));
    }
  }
  return null;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export function buildQueryString(
  params?: Record<string, string | number | boolean | null | undefined>
): string {
  if (!params) return "";
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      search.set(key, String(value));
    }
  }
  const encoded = search.toString();
  return encoded ? `?${encoded}` : "";
}

async function parseErrorResponse(response: Response): Promise<ApiError> {
  let detail = `Request failed with HTTP ${response.status}`;
  let code: string | undefined;

  try {
    const body = (await response.json()) as {
      detail?: string | Array<{ msg?: string }>;
      code?: string;
    };
    if (typeof body.detail === "string" && body.detail.trim()) {
      detail = body.detail;
    } else if (Array.isArray(body.detail) && body.detail.length > 0) {
      detail = body.detail
        .map((item) => item.msg)
        .filter(Boolean)
        .join("; ");
    }
    code = body.code;
  } catch {
    // Response body is not JSON; keep HTTP status fallback.
  }

  return new ApiError(detail, response.status, code);
}

async function tryRefreshAccessToken(): Promise<string | null> {
  if (!refreshSessionHandler) return null;
  if (!inFlightRefresh) {
    inFlightRefresh = refreshSessionHandler().finally(() => {
      inFlightRefresh = null;
    });
  }
  return inFlightRefresh;
}

interface ApiRequestOptions extends RequestInit {
  signal?: AbortSignal;
  skipAuthRefresh?: boolean;
  includeCsrfHeader?: boolean;
}

async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const {
    skipAuthRefresh = false,
    includeCsrfHeader = false,
    headers: customHeaders,
    ...fetchOptions
  } = options;

  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(fetchOptions.body ? { "Content-Type": "application/json" } : {}),
  };

  if (accessTokenMemory) {
    headers.Authorization = `Bearer ${accessTokenMemory}`;
  }

  if (includeCsrfHeader) {
    const csrf = getCookieValue(CSRF_COOKIE_NAME);
    if (csrf) {
      headers["X-CSRF-Token"] = csrf;
    }
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${normalizedPath}`, {
      ...fetchOptions,
      credentials: "include",
      headers: {
        ...headers,
        ...(customHeaders as Record<string, string> | undefined),
      },
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
    throw new ApiError(
      `Unable to reach the WorkSphere API at ${API_BASE_URL}. Ensure the backend server is running and CORS is allowed.`,
      0,
      "network_error"
    );
  }

  if (
    response.status === 401 &&
    !skipAuthRefresh &&
    !normalizedPath.startsWith("/auth/")
  ) {
    const refreshedToken = await tryRefreshAccessToken();
    if (refreshedToken) {
      return apiRequest<T>(path, { ...options, skipAuthRefresh: true });
    }
  }

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export async function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  return apiRequest<T>(path, { method: "GET", signal });
}

export async function apiPost<TResponse, TBody>(
  path: string,
  body: TBody,
  options?: { signal?: AbortSignal; skipAuthRefresh?: boolean; includeCsrfHeader?: boolean }
): Promise<TResponse> {
  return apiRequest<TResponse>(path, {
    method: "POST",
    body: JSON.stringify(body),
    ...options,
  });
}

export async function apiPatch<TResponse, TBody>(
  path: string,
  body: TBody,
  signal?: AbortSignal
): Promise<TResponse> {
  return apiRequest<TResponse>(path, {
    method: "PATCH",
    body: JSON.stringify(body),
    signal,
  });
}

export async function apiDelete(path: string, signal?: AbortSignal): Promise<void> {
  return apiRequest<void>(path, { method: "DELETE", signal });
}
