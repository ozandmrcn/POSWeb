/* Creates a waiter service or add-items request with one replay-safe key. */
"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import { createIdempotencyKey } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { requestKeys } from "../keys";
import type { CreateTableRequestInput, TableRequest } from "../types";

export interface CreateTableRequestOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export function useCreateTableRequest(options: CreateTableRequestOptions = {}) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: requestKeys.create(options.businessId ?? null),
    mutationFn: ({
      input,
      idempotencyKey,
    }: {
      input: CreateTableRequestInput;
      idempotencyKey?: string;
    }) => {
      const key = idempotencyKey ?? createIdempotencyKey();
      return manager.withSessionRetry(
        () =>
          client.post<TableRequest>("/v1/table-requests", input, {
            idempotencyKey: key,
          }),
        { method: "POST", idempotencyKey: key },
      );
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: requestKeys.all(options.businessId ?? null),
      });
    },
  });
}
