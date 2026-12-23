/*
 * Name of the person who opened a bill.
 *
 * The backend sends `openedByUserName` with the answer to a write and with
 * realtime events, but its list and detail reads currently answer null, so a
 * name taken from the bill alone disappears on the next refetch. The first
 * audit log entry of the bill holds the same name and is used as the source
 * whenever the bill has none. The opener never changes, so it is asked once.
 */
"use client";

import { useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { Bill, ListBillAuditLogsResponse } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { billKeys } from "../keys";

export interface BillOpenerOptions {
  businessId: string | null;
  client?: ApiClient;
  manager?: SessionManager;
}

function nameOrNull(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export function useBillOpener(
  bill: Bill | null | undefined,
  options: BillOpenerOptions,
): string | null {
  const name = nameOrNull(bill?.openedByUserName);
  const query = useQuery({
    queryKey: billKeys.opener(options.businessId, bill?.id ?? ""),
    queryFn: async ({ signal }) => {
      const manager = options.manager ?? defaultSession;
      const client = options.client ?? createAuthenticatedClient(manager);
      const logs = await manager.withSessionRetry(
        () =>
          client.get<ListBillAuditLogsResponse>(`/v1/bills/${bill!.id}/logs`, {
            query: { limit: 1 },
            signal,
          }),
        { method: "GET" },
      );
      // Entries are oldest first. Bills from before the audit log have none.
      const first = logs.data[0];
      return first?.action === "BILL_OPENED"
        ? nameOrNull(first.actorUserName)
        : null;
    },
    // Keeps a name that arrived with the bill for when a refetch drops it.
    initialData: name ?? undefined,
    enabled: Boolean(bill && options.businessId) && name === null,
    staleTime: Infinity,
    retry: false,
  });
  return name ?? query.data ?? null;
}
