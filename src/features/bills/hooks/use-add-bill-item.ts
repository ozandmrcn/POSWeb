/*
 * Add-bill-item mutation hook (Web PLAN 3.1f, decision D7).
 *
 * `POST /v1/bills/{billId}/items` adds a product line to an open bill
 * with an optional 120-character note. The `Idempotency-Key` is
 * optional; when the caller does not supply one the hook generates a
 * single key per intent. On success the bill detail and the business
 * bill list are invalidated so the bill screen and tables screen
 * refetch. It issues no tokens, so it calls the backend directly with
 * the session-authenticated client; as a mutation with an idempotency
 * key it is replay-safe once after a refresh.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { Bill } from "@/lib/api/types";
import { createIdempotencyKey } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { billKeys } from "../keys";

export interface AddBillItemOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface AddBillItemInput {
  billId: string;
  productId?: string;
  barcode?: string;
  quantity: number;
  note?: string;
  version?: number | string;
  idempotencyKey?: string;
}

export function addBillItemMutationOptions(options: AddBillItemOptions = {}) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: billKeys.addItem(options.businessId ?? null),
    mutationFn: ({
      billId,
      productId,
      barcode,
      quantity,
      note,
      version,
      idempotencyKey,
    }: AddBillItemInput) => {
      const key = idempotencyKey ?? createIdempotencyKey();
      return manager.withSessionRetry(
        () =>
          client.post<Bill>(
            `/v1/bills/${billId}/items`,
            {
              productId,
              barcode,
              quantity,
              note,
            },
            { idempotencyKey: key, ifMatch: version },
          ),
        { method: "POST", idempotencyKey: key, ifMatch: version },
      );
    },
  });
}

export function useAddBillItem(options: AddBillItemOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...addBillItemMutationOptions(options),
    onSuccess: async (data, variables) => {
      // The mutation response is the authoritative post-add bill. Seed the
      // active detail cache before invalidating so the UI cannot briefly show
      // totals from the pre-add query while the refetch is in flight.
      queryClient.setQueryData(
        billKeys.detail(options.businessId ?? null, variables.billId),
        data,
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
