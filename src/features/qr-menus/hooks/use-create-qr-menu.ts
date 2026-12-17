/*
 * Create QR menu mutation hook (Web PLAN 3.1m, decision D7).
 *
 * `POST /v1/qr-menus` creates a named QR menu for the active business.
 * OWNER only; the backend enforces role and access level (403/404
 * otherwise) and the hook does not decide. On success it returns the
 * created `QrMenu` and invalidates the tenant's QR menu list so the new
 * menu appears. It issues no tokens, so it calls the backend directly
 * with the session-authenticated client, and as a mutation without an
 * idempotency key it is never auto-replayed.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { CreateQrMenuRequest, QrMenu } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { qrMenuKeys } from "../keys";

export interface CreateQrMenuOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export function createQrMenuMutationOptions(options: CreateQrMenuOptions = {}) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: qrMenuKeys.create(options.businessId ?? null),
    mutationFn: (input: CreateQrMenuRequest) =>
      client.post<QrMenu>("/v1/qr-menus", input),
  });
}

export function useCreateQrMenu(options: CreateQrMenuOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...createQrMenuMutationOptions(options),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: qrMenuKeys.list(options.businessId ?? null),
      });
    },
  });
}
