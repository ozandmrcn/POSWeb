/*
 * Single-bill read hook (Web PLAN 3.1f, decision D7).
 *
 * `GET /v1/bills/{billId}` returns one bill with its items, discounts,
 * payments and totals. It uses the session-authenticated client with
 * `withSessionRetry` as a replayable GET (one refresh + replay on 401).
 * Disabled until an id is supplied. The key slot is the active business
 * id (null when the caller does not pass one), never the bill id.
 */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { Bill } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { billKeys } from "../keys";

export interface GetBillOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
  enabled?: boolean;
}

export function getBillQueryOptions(
  targetBillId: string,
  options: GetBillOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return queryOptions({
    queryKey: billKeys.detail(options.businessId ?? null, targetBillId),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () => client.get<Bill>(`/v1/bills/${targetBillId}`, { signal }),
        { method: "GET" },
      ),
  });
}

export function useGetBill(
  targetBillId: string | null | undefined,
  options: GetBillOptions = {},
) {
  return useQuery({
    ...getBillQueryOptions(targetBillId ?? "", options),
    enabled: (options.enabled ?? true) && Boolean(targetBillId),
  });
}
