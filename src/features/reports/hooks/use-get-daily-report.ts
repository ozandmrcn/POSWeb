/*
 * Daily report read hook (Web PLAN 3.1g, decision D7).
 *
 * `GET /v1/reports/daily?date=YYYY-MM-DD` returns one day's revenue,
 * bill count and product sales for the active business. The `date`
 * parameter is required; the hook stays disabled until one is supplied.
 * It uses the session-authenticated client with `withSessionRetry` as a
 * replayable GET (one refresh + replay on 401). Money stays integer
 * kurus on the wire and is only formatted at display time. Shapes come
 * from `docs/openapi.json`.
 */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { DailyReport } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { reportKeys } from "../keys";

export interface GetDailyReportOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
  enabled?: boolean;
}

export function getDailyReportQueryOptions(
  targetDate: string,
  options: GetDailyReportOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return queryOptions({
    queryKey: reportKeys.daily(options.businessId ?? null, targetDate),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<DailyReport>("/v1/reports/daily", {
            query: { date: targetDate },
            signal,
          }),
        { method: "GET" },
      ),
  });
}

export function useGetDailyReport(
  targetDate: string | null | undefined,
  options: GetDailyReportOptions = {},
) {
  return useQuery({
    ...getDailyReportQueryOptions(targetDate ?? "", options),
    enabled: (options.enabled ?? true) && Boolean(targetDate),
  });
}
