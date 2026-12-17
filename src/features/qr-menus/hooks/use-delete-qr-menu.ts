/*
 * Delete QR menu mutation hook (Web PLAN 3.1m, decision D7).
 *
 * `DELETE /v1/qr-menus/{qrMenuId}` deletes a QR menu (OWNER only) and
 * answers `204` with no body. On success it invalidates the detail, list
 * and all QR menu caches for the business so no deleted menu survives in
 * the cache.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { qrMenuKeys } from "../keys";

export interface DeleteQrMenuOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface DeleteQrMenuInput {
  qrMenuId: string;
}

export function deleteQrMenuMutationOptions(options: DeleteQrMenuOptions = {}) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: qrMenuKeys.delete(options.businessId ?? null),
    mutationFn: ({ qrMenuId }: DeleteQrMenuInput) =>
      client.delete<void>(`/v1/qr-menus/${qrMenuId}`),
  });
}

export function useDeleteQrMenu(options: DeleteQrMenuOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...deleteQrMenuMutationOptions(options),
    onSuccess: async (_, { qrMenuId }) => {
      await queryClient.invalidateQueries({
        queryKey: qrMenuKeys.all(options.businessId ?? null),
      });
      await queryClient.invalidateQueries({
        queryKey: qrMenuKeys.detail(options.businessId ?? null, qrMenuId),
      });
      await queryClient.invalidateQueries({
        queryKey: qrMenuKeys.list(options.businessId ?? null),
      });
    },
  });
}
