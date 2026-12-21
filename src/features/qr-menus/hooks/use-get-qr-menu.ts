/*
 * Get one QR menu read hook (Web PLAN 3.1m, decision D7).
 *
 * `GET /v1/qr-menus/{qrMenuId}` returns one permitted QR menu with its
 * `menuPath`, `menuUrl`, `qrImageUrl`, `qrImageDataUrl` and `productIds`.
 * It uses the session-authenticated client with `withSessionRetry` as a
 * replayable GET (one refresh + replay on 401). Disabled until an id is
 * supplied. The key slot is the active business id, never the menu id.
 */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { QrMenu } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { qrMenuKeys } from "../keys";

export interface GetQrMenuOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
  enabled?: boolean;
}

export function getQrMenuQueryOptions(
  qrMenuId: string,
  options: GetQrMenuOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return queryOptions({
    queryKey: qrMenuKeys.detail(options.businessId ?? null, qrMenuId),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () => client.get<QrMenu>(`/v1/qr-menus/${qrMenuId}`, { signal }),
        { method: "GET" },
      ),
  });
}

export function useGetQrMenu(
  qrMenuId: string | null | undefined,
  options: GetQrMenuOptions = {},
) {
  return useQuery({
    ...getQrMenuQueryOptions(qrMenuId ?? "", options),
    enabled: (options.enabled ?? true) && Boolean(qrMenuId),
  });
}
