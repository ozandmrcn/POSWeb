/*
 * Get QR menu read hook for the QR image endpoint (Web PLAN 3.1m, decision D7).
 *
 * `GET /v1/qr-menus/{qrMenuId}/qr` (OWNER/CASHIER) returns the QR menu's
 * published fields (`id`, `name`, `menuPath`, `menuUrl`, `qrImageUrl`,
 * `qrImageDataUrl`, `productIds`). The OpenAPI snapshot marks this path as a
 * binary PNG stream while the JSON transport can only parse JSON bodies, so
 * per PLAN 3.1m the hook returns the menu DTO shape (`QrMenu`) that the JSON
 * client and MSW mocks carry. It uses the session-authenticated client with
 * `withSessionRetry` as a replayable GET. Disabled until an id is supplied.
 * The key slot is the active business id, never the menu id.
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

export interface GetQrMenuQrOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
  enabled?: boolean;
}

export function getQrMenuQrQueryOptions(
  qrMenuId: string,
  options: GetQrMenuQrOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return queryOptions({
    queryKey: qrMenuKeys.qr(options.businessId ?? null, qrMenuId),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () => client.get<QrMenu>(`/v1/qr-menus/${qrMenuId}/qr`, { signal }),
        { method: "GET" },
      ),
  });
}

export function useGetQrMenuQr(
  qrMenuId: string | null | undefined,
  options: GetQrMenuQrOptions = {},
) {
  return useQuery({
    ...getQrMenuQrQueryOptions(qrMenuId ?? "", options),
    enabled: (options.enabled ?? true) && Boolean(qrMenuId),
  });
}
