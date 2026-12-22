/*
 * Bill audit log read hook (Web PLAN 16.3).
 *
 * `GET /v1/bills/{billId}/logs` returns the chronological, append-only
 * audit log entries for one bill (who opened it, added or removed items,
 * applied discounts, recorded or voided payments, moved, merged, closed
 * or cancelled it), cursor-paginated via `meta.nextCursor`/`hasMore`. It
 * is `BILLS_READ` protected on the backend; the client never decides who
 * may see it — it renders what the caller allows and surfaces a clean
 * translated state when the backend answers `403`.
 *
 * It uses the session-authenticated client with `withSessionRetry` as a
 * replayable GET (one refresh + replay on `401`). Disabled until a bill
 * id is supplied. Money stays server-owned; nothing here is derived.
 */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { ListBillAuditLogsResponse } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { billKeys } from "../keys";

export interface ListBillLogsOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
  billId?: string;
  cursor?: string | null;
  limit?: number;
  enabled?: boolean;
}

export function listBillLogsQueryOptions(options: ListBillLogsOptions = {}) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return queryOptions({
    queryKey: billKeys.logs(options.businessId ?? null, options.billId ?? "", {
      cursor: options.cursor ?? undefined,
      limit: options.limit ?? undefined,
    }),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<ListBillAuditLogsResponse>(
            `/v1/bills/${options.billId}/logs`,
            {
              query: {
                cursor: options.cursor ?? undefined,
                limit: options.limit ?? undefined,
              },
              signal,
            },
          ),
        { method: "GET" },
      ),
    enabled:
      (options.enabled ?? true) &&
      Boolean(options.businessId) &&
      Boolean(options.billId),
  });
}

export function useListBillLogs(options: ListBillLogsOptions = {}) {
  return useQuery({
    ...listBillLogsQueryOptions(options),
    enabled:
      (options.enabled ?? true) &&
      Boolean(options.businessId) &&
      Boolean(options.billId),
  });
}
