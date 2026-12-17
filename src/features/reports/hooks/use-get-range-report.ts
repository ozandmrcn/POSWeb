/*
 * Range report read hook (Web PLAN 3.1j, decision D7).
 *
 * `GET /v1/reports/range?from=YYYY-MM-DD&to=YYYY-MM-DD` returns revenue,
 * bill counts, VAT/discount totals, payment-method and bill-type
 * breakdowns over an inclusive date range (max 366 days) for the active
 * business. Both `from` and `to` are required; the hook stays disabled
 * until both are supplied. It uses the session-authenticated client with
 * `withSessionRetry` as a replayable GET (one refresh + replay on 401).
 * Money stays integer kurus on the wire and is only formatted at display
 * time. Shapes come from `docs/openapi.json`.
 */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { DailyReportRange } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { reportKeys } from "../keys";

export interface GetRangeReportOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
  enabled?: boolean;
}

export function getRangeReportQueryOptions(
  params: { from: string; to: string },
  options: GetRangeReportOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return queryOptions({
    queryKey: reportKeys.range(options.businessId ?? null, params),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<DailyReportRange>("/v1/reports/range", {
            query: { from: params.from, to: params.to },
            signal,
          }),
        { method: "GET" },
      ),
  });
}

export function useGetRangeReport(
  params: { from: string | null | undefined; to: string | null | undefined },
  options: GetRangeReportOptions = {},
) {
  return useQuery({
    ...getRangeReportQueryOptions(
      { from: params.from ?? "", to: params.to ?? "" },
      options,
    ),
    enabled:
      (options.enabled ?? true) && Boolean(params.from) && Boolean(params.to),
  });
}
