/*
 * Get public QR menu read hook (Web PLAN 3.1m, decision D7).
 *
 * `GET /v1/public/qr-menus/{qrMenuId}` is unauthenticated: no bearer
 * token is sent (`withAuth: false`) and it returns the live active menu
 * (`PublicQrMenuResponse`). It supports `ETag`/`304` through an optional
 * `ifNoneMatch` value sent as the `If-None-Match` header. Because the
 * endpoint is public it uses the default client, not the session client,
 * and never replays through `withSessionRetry`.
 */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import { apiClient, type ApiClient } from "@/lib/api/client";
import type { PublicQrMenuResponse } from "@/lib/api/types";
import { qrMenuKeys } from "../keys";

export interface GetPublicQrMenuOptions {
  client?: ApiClient;
  ifNoneMatch?: string;
  enabled?: boolean;
  /** A server-rendered answer to start from. */
  initialData?: PublicQrMenuResponse;
}

export function getPublicQrMenuQueryOptions(
  qrMenuId: string,
  options: GetPublicQrMenuOptions = {},
) {
  const client = options.client ?? apiClient;
  return queryOptions({
    queryKey: qrMenuKeys.public.detail(qrMenuId),
    queryFn: ({ signal }) =>
      client.get<PublicQrMenuResponse>(`/v1/public/qr-menus/${qrMenuId}`, {
        withAuth: false,
        headers: options.ifNoneMatch
          ? { "If-None-Match": options.ifNoneMatch }
          : undefined,
        signal,
      }),
  });
}

export function useGetPublicQrMenu(
  qrMenuId: string | null | undefined,
  options: GetPublicQrMenuOptions = {},
) {
  return useQuery({
    ...getPublicQrMenuQueryOptions(qrMenuId ?? "", options),
    enabled: (options.enabled ?? true) && Boolean(qrMenuId),
    initialData: options.initialData,
  });
}
