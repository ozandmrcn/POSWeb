/*
 * Hourly sales read hook (Web PLAN 16.6).
 *
 * `GET /v1/reports/hourly?date=YYYY-MM-DD` returns the 24 hourly sales
 * buckets (00-23 in the business timezone) plus the current table
 * occupancy for the active business. It is the live Overview data source:
 * current table occupancy and a left-to-right hourly sales progression,
 * never a historical range. The `date` parameter is required; the hook
 * stays disabled until one is supplied. It uses the session-authenticated
 * client with `withSessionRetry` as a replayable GET (one refresh + replay
 * on 401). Money stays integer kurus on the wire and is only formatted at
 * display time. Shapes come from `docs/openapi.json`.
 */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { HourlySales } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { reportKeys } from "../keys";

export interface GetHourlyReportOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
  enabled?: boolean;
  includeMinutes?: boolean;
  /** Keeps a live screen current; off by default. */
  refetchInterval?: number;
}

export function getHourlyReportQueryOptions(
  targetDate: string,
  options: GetHourlyReportOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return queryOptions({
    queryKey: reportKeys.hourly(options.businessId ?? null, {
      date: targetDate,
      includeMinutes: options.includeMinutes,
    }),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<HourlySales>("/v1/reports/hourly", {
            query: {
              date: targetDate,
              ...(options.includeMinutes !== undefined && {
                includeMinutes: options.includeMinutes,
              }),
            },
            signal,
          }),
        { method: "GET" },
      ),
  });
}

export function useGetHourlyReport(
  targetDate: string | null | undefined,
  options: GetHourlyReportOptions = {},
) {
  return useQuery({
    ...getHourlyReportQueryOptions(targetDate ?? "", options),
    enabled: (options.enabled ?? true) && Boolean(targetDate),
    refetchInterval: options.refetchInterval,
  });
}
