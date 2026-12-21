/*
 * Open-bill mutation hook (Web PLAN 3.1f, decision D7).
 *
 * `POST /v1/bills` opens a bill on a table. The `Idempotency-Key` is
 * optional; when the caller does not supply one the hook generates a
 * single key per intent so retries replay safely. On success the bill
 * list cache for the business is invalidated so the tables screen sees
 * the newly occupied table. It issues no tokens, so it calls the
 * backend directly with the session-authenticated client; as a
 * mutation with an idempotency key it is replay-safe once after a
 * refresh, but never auto-replayed without one.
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

export interface OpenBillOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface OpenBillInput {
  tableId?: string;
  billType?: "DINE_IN" | "TAKEAWAY" | "COUNTER";
  label?: string;
  occurredAt?: string;
  idempotencyKey?: string;
}

export function openBillMutationOptions(options: OpenBillOptions = {}) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: billKeys.open(options.businessId ?? null),
    mutationFn: ({
      tableId,
      billType,
      label,
      occurredAt,
      idempotencyKey,
    }: OpenBillInput) => {
      const key = idempotencyKey ?? createIdempotencyKey();
      return manager.withSessionRetry(
        () =>
          client.post<Bill>(
            "/v1/bills",
            {
              tableId,
              // A table bill is always dine-in. The table screen supplies only
              // the table id, while quick bills provide their explicit type.
              billType: billType ?? (tableId ? "DINE_IN" : undefined),
              label,
              occurredAt,
            },
            { idempotencyKey: key },
          ),
        { method: "POST", idempotencyKey: key },
      );
    },
  });
}

export function useOpenBill(options: OpenBillOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation({
    ...openBillMutationOptions(options),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: billKeys.all(options.businessId ?? null),
      });
    },
  });
}
