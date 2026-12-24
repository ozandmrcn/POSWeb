/*
 * Merge-bill mutation hook (Web PLAN 16.9, decision D7).
 *
 * `POST /v1/bills/{billId}/merge` merges an open bill (the source) into
 * another open bill (the target) in the same business. POSBackend 17.1
 * publishes this endpoint, so it is wired to the real contract: the body
 * carries `targetBillId` (required) and an optional `targetVersion`; a
 * required `Idempotency-Key` and an `If-Match` with the source bill's
 * version guard the mutation. A stale version becomes `409 VERSION_CONFLICT`
 * that the hook only propagates; the UI decides what to show. On success the
 * bill detail and the business bill list are invalidated. It issues no
 * tokens, so it calls the backend directly with the session-authenticated
 * client; as a mutation carrying both replay keys it is replay-safe once
 * after a refresh. Shapes come from `docs/openapi.json`.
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
import { tableKeys } from "@/features/tables/keys";
import { billKeys } from "../keys";

export interface MergeBillOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface MergeBillInput {
  billId: string;
  targetBillId: string;
  targetVersion?: number;
  version?: number | string;
  idempotencyKey?: string;
}

export function mergeBillMutationOptions(options: MergeBillOptions = {}) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: billKeys.merge(options.businessId ?? null),
    mutationFn: ({
      billId,
      targetBillId,
      targetVersion,
      version,
      idempotencyKey,
    }: MergeBillInput) => {
      const key = idempotencyKey ?? createIdempotencyKey();
      return manager.withSessionRetry(
        () =>
          client.post<Bill>(
            `/v1/bills/${billId}/merge`,
            {
              targetBillId,
              ...(targetVersion !== undefined ? { targetVersion } : {}),
            },
            { idempotencyKey: key, ifMatch: version },
          ),
        { method: "POST", idempotencyKey: key, ifMatch: version },
      );
    },
  });
}

export function useMergeBill(options: MergeBillOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...mergeBillMutationOptions(options),
    onSuccess: async (_data, variables) => {
      await queryClient.invalidateQueries({
        queryKey: billKeys.all(options.businessId ?? null),
      });
      // Table rows name their open bill, and a shared bill that ends also
      // ends its table group.
      await queryClient.invalidateQueries({
        queryKey: tableKeys.all(options.businessId ?? null),
      });
      await queryClient.invalidateQueries({
        queryKey: billKeys.detail(options.businessId ?? null, variables.billId),
      });
      await queryClient.invalidateQueries({
        queryKey: billKeys.detail(
          options.businessId ?? null,
          variables.targetBillId,
        ),
      });
    },
  });
}
