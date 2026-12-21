/*
 * Public backend liveness hook. Health is read-only and intentionally does
 * not restore a session or send an access token; authenticated POS surfaces
 * use it only as an operational signal, never as business authorization.
 */

"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import { createApiClient, type ApiClient } from "@/lib/api/client";
import { healthKeys } from "../keys";

export interface HealthResponse {
  status: string;
  info?: Record<string, unknown>;
  error?: Record<string, unknown>;
  details?: Record<string, unknown>;
}

export interface HealthCheckOptions {
  client?: ApiClient;
  enabled?: boolean;
}

export function getHealthCheckQueryOptions(options: HealthCheckOptions = {}) {
  const client = options.client ?? createApiClient();
  return queryOptions({
    queryKey: healthKeys.all,
    queryFn: ({ signal }) =>
      client.get<HealthResponse>("/v1/health", {
        signal,
        withAuth: false,
      }),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    retry: false,
  });
}

export function useHealthCheck(options: HealthCheckOptions = {}) {
  return useQuery({
    ...getHealthCheckQueryOptions(options),
    enabled: options.enabled ?? true,
  });
}
