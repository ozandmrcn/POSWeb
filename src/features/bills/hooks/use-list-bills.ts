/*
 * List-bills read hook (Web PLAN 3.1f, decision D7).
 *
 * `GET /v1/bills` returns cursor-paginated bills for the active
 * business, optionally filtered by `status` and `tableId`. It uses the
 * session-authenticated client with `withSessionRetry` as a replayable
 * GET (one refresh + replay on 401). The list key carries cursor, limit
 * and both filters (see `keys.ts`) so pages never collide in the cache.
 * `limit: "all"` reads every page and answers them as one.
 */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import { ALL_PAGES, fetchAllPages } from "@/lib/api/all-pages";
import type { ApiClient } from "@/lib/api/client";
import type { Bill, ListResponse } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { billKeys } from "../keys";

export interface ListBillsOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
  enabled?: boolean;
  limit?: number | typeof ALL_PAGES;
  cursor?: string;
  status?: "OPEN" | "CLOSED" | "CANCELLED";
  tableId?: string;
  billType?: "DINE_IN" | "TAKEAWAY" | "COUNTER";
  fiscal?: "missing";
  from?: string;
  to?: string;
  orderPhase?: "OPEN_ORDER" | "PREPARING" | "READY" | "SERVED";
  sort?: "newest" | "oldest";
  actorUserId?: string;
  paymentMethod?: "CASH" | "CARD" | "MEAL_VOUCHER" | "OTHER";
  dateField?: "openedAt" | "closedAt";
}

export function listBillsQueryOptions(options: ListBillsOptions = {}) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return queryOptions({
    queryKey: billKeys.list(options.businessId ?? null, {
      limit: options.limit,
      cursor: options.cursor,
      status: options.status,
      tableId: options.tableId,
      billType: options.billType,
      fiscal: options.fiscal,
      from: options.from,
      to: options.to,
      orderPhase: options.orderPhase,
      sort: options.sort,
      actorUserId: options.actorUserId,
      paymentMethod: options.paymentMethod,
      dateField: options.dateField,
    }),
    queryFn: ({ signal }) => {
      const fetchPage = (page: { limit?: number; cursor?: string }) =>
        manager.withSessionRetry(
          () =>
            client.get<ListResponse<Bill>>("/v1/bills", {
              query: {
                ...page,
                status: options.status,
                tableId: options.tableId,
                billType: options.billType,
                fiscal: options.fiscal,
                from: options.from,
                to: options.to,
                orderPhase: options.orderPhase,
                sort: options.sort,
                actorUserId: options.actorUserId,
                paymentMethod: options.paymentMethod,
                dateField: options.dateField,
              },
              signal,
            }),
          { method: "GET" },
        );
      return options.limit === ALL_PAGES
        ? fetchAllPages(fetchPage)
        : fetchPage({ limit: options.limit, cursor: options.cursor });
    },
  });
}

export function useListBills(options: ListBillsOptions = {}) {
  return useQuery({
    ...listBillsQueryOptions(options),
    enabled: options.enabled ?? true,
  });
}
