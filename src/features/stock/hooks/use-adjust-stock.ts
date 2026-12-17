/*
 * Adjust-stock mutation hook (Web PLAN 3.1l, decision D7).
 *
 * `POST /v1/stock/adjustments` records a DELTA or COUNT movement for a
 * product with stock tracking enabled. It carries a required `reason` and
 * an optional `Idempotency-Key` (generated once per intent when the caller
 * does not supply one). Because the key makes the mutation replay-safe, a
 * `401` is retried once after a refresh and the request is replayed with
 * the same key. A `422 STOCK_TRACKING_DISABLED` propagates to the caller;
 * the UI must disable the action until tracking is enabled on the product.
 * On success the stock caches are invalidated. It issues no tokens, so it
 * calls the backend directly with the session-authenticated client.
 * Shapes come from `docs/openapi.json`.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { AdjustStockResponse } from "@/lib/api/types";
import { createIdempotencyKey } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { stockKeys } from "../keys";

export interface AdjustStockOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface AdjustStockInput {
  productId: string;
  mode: "DELTA" | "COUNT";
  quantity: number;
  reason: string;
  idempotencyKey?: string;
}

export function adjustStockMutationOptions(options: AdjustStockOptions = {}) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: stockKeys.adjust(options.businessId ?? null),
    mutationFn: ({
      productId,
      mode,
      quantity,
      reason,
      idempotencyKey,
    }: AdjustStockInput & { idempotencyKey?: string }) => {
      const key = idempotencyKey ?? createIdempotencyKey();
      return manager.withSessionRetry(
        () =>
          client.post<AdjustStockResponse>(
            `/v1/stock/adjustments`,
            { productId, mode, quantity, reason },
            { idempotencyKey: key },
          ),
        { method: "POST", idempotencyKey: key },
      );
    },
  });
}

export function useAdjustStock(options: AdjustStockOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...adjustStockMutationOptions(options),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: stockKeys.all(options.businessId ?? null),
      });
    },
  });
}
