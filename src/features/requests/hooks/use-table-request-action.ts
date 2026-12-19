/* Shared transport for the four versioned table-request action endpoints. */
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
import type { TableRequest, TableRequestAction } from "../types";

export interface TableRequestActionOptions {
  action: TableRequestAction;
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface TableRequestActionInput {
  requestId: string;
  version: number;
  rejectionReason?: string;
  idempotencyKey?: string;
}

export function useTableRequestAction(options: TableRequestActionOptions) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: requestKeys.action(options.businessId ?? null, options.action),
    mutationFn: ({
      requestId,
      version,
      rejectionReason,
      idempotencyKey,
    }: TableRequestActionInput) => {
      const key = idempotencyKey ?? createIdempotencyKey();
      return manager.withSessionRetry(
        () =>
          client.post<TableRequest>(
            `/v1/table-requests/${requestId}/${options.action}`,
            options.action === "reject" ? { rejectionReason } : undefined,
            { idempotencyKey: key, ifMatch: version },
          ),
        { method: "POST", idempotencyKey: key, ifMatch: version },
      );
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: requestKeys.all(options.businessId ?? null),
      });
    },
  });
}
