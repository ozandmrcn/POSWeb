/*
 * Send an open bill's unsent lines to the kitchen/bar (Web PLAN 13.8).
 *
 * The backend treats this as a kitchen-ticket workflow, not as a receipt kind:
 * it returns station-grouped server snapshots and broadcasts a matching
 * `kitchen.ticket` event. The browser prints only after the user explicitly
 * presses the action, and the idempotency key is reused on refresh replay.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import { createIdempotencyKey } from "@/lib/api/client";
import type { SendBillResponse } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { billKeys } from "../keys";

export interface SendBillOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface SendBillInput {
  billId: string;
  version?: number | string;
  idempotencyKey?: string;
}

export function sendBillMutationOptions(options: SendBillOptions = {}) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: [...billKeys.all(options.businessId ?? null), "send"],
    mutationFn: ({ billId, version, idempotencyKey }: SendBillInput) => {
      const key = idempotencyKey ?? createIdempotencyKey();
      return manager.withSessionRetry(
        () =>
          client.post<SendBillResponse>(`/v1/bills/${billId}/send`, undefined, {
            idempotencyKey: key,
            ifMatch: version,
          }),
        { method: "POST", idempotencyKey: key, ifMatch: version },
      );
    },
  });
}

export function useSendBill(options: SendBillOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...sendBillMutationOptions(options),
    onSuccess: async (data, variables) => {
      queryClient.setQueryData(
        billKeys.detail(options.businessId ?? null, variables.billId),
        data.bill,
      );
      await queryClient.invalidateQueries({
        queryKey: billKeys.all(options.businessId ?? null),
      });
      await queryClient.invalidateQueries({
        queryKey: billKeys.detail(options.businessId ?? null, variables.billId),
      });
    },
  });
}
