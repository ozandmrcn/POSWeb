/*
 * Update QR menu mutation hook (Web PLAN 3.1m, decision D7).
 *
 * `PATCH /v1/qr-menus/{qrMenuId}` updates a QR menu (name, productIds,
 * isActive). OWNER only; the backend enforces role and access level and
 * the hook does not decide. On success it returns the updated `QrMenu`
 * and invalidates the detail and list caches for the business.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { QrMenu, UpdateQrMenuRequest } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { qrMenuKeys } from "../keys";

export interface UpdateQrMenuOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface UpdateQrMenuInput {
  qrMenuId: string;
  input: UpdateQrMenuRequest;
}

export function updateQrMenuMutationOptions(options: UpdateQrMenuOptions = {}) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: qrMenuKeys.update(options.businessId ?? null),
    mutationFn: ({ qrMenuId, input }: UpdateQrMenuInput) =>
      client.patch<QrMenu>(`/v1/qr-menus/${qrMenuId}`, input),
  });
}

export function useUpdateQrMenu(options: UpdateQrMenuOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...updateQrMenuMutationOptions(options),
    onSuccess: async (_, { qrMenuId }) => {
      await queryClient.invalidateQueries({
        queryKey: qrMenuKeys.detail(options.businessId ?? null, qrMenuId),
      });
      await queryClient.invalidateQueries({
        queryKey: qrMenuKeys.list(options.businessId ?? null),
      });
    },
  });
}
