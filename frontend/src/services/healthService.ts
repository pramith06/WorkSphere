import { apiGet } from "./apiClient";
import type { HealthResponse } from "../types/health";

export async function fetchHealthStatus(
  signal?: AbortSignal
): Promise<HealthResponse> {
  return apiGet<HealthResponse>("/health", signal);
}
