/*
 * List QR menus read hook (Web PLAN 3.1m, decision D7).
 *
 * `GET /v1/qr-menus` returns manageable menus to owners/cashiers and published
 * menus to waiters. It uses
 * the session-authenticated client with `withSessionRetry` as a replayable
 * GET (one refresh + replay on 401). The key slot is the active business id
 * (null when the caller does not pass one).
 */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { ListQrMenusResponse } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { qrMenuKeys } from "../keys";

export interface ListQrMenusOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
  enabled?: boolean;
}

export function listQrMenusQueryOptions(options: ListQrMenusOptions = {}) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return queryOptions({
    queryKey: qrMenuKeys.list(options.businessId ?? null),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () => client.get<ListQrMenusResponse>("/v1/qr-menus", { signal }),
        { method: "GET" },
      ),
  });
}

export function useListQrMenus(options: ListQrMenusOptions = {}) {
  return useQuery({
    ...listQrMenusQueryOptions(options),
    enabled: options.enabled ?? true,
  });
}
