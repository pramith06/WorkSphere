import { useQuery } from "@tanstack/react-query";
import { fetchHealthStatus } from "../services/healthService";

export const HEALTH_QUERY_KEY = ["system", "health"] as const;

export function useHealthQuery() {
  return useQuery({
    queryKey: HEALTH_QUERY_KEY,
    queryFn: ({ signal }) => fetchHealthStatus(signal),
    retry: 1,
    refetchOnWindowFocus: false,
    staleTime: 30_000,
  });
}
