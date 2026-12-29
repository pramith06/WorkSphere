export interface DatabaseHealth {
  connected: boolean;
  status: "connected" | "disconnected";
  detail: string;
}

export interface HealthResponse {
  status: "ok" | "degraded";
  service: string;
  version: string;
  environment: string;
  database: DatabaseHealth;
  timestamp: string;
}
