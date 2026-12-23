/*
 * Links tables so they share one open bill (backend 18.5):
 * `POST /v1/table-groups`. `billVersions` must list every open bill the user
 * saw on these tables; any difference answers `409 VERSION_CONFLICT`. The
 * replay guard keeps one `Idempotency-Key` for a request whose answer was lost.
 */
"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { billKeys } from "@/features/bills/keys";
import { reconcileBillUpdated } from "@/features/bills/realtime";
import type { ApiClient } from "@/lib/api/client";
import { createReplayGuard } from "@/lib/api/replay-guard";
import type {
  CreateTableGroupRequest,
  TableGroupResponse,
} from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { tableKeys } from "../keys";

export interface TableGroupMutationOptions {
  businessId: string | null;
  client?: ApiClient;
  manager?: SessionManager;
}

export function useLinkTables(options: TableGroupMutationOptions) {
  const queryClient = useQueryClient();
  const { businessId } = options;
  const [attempt] = useState(createReplayGuard);

  return useMutation({
    mutationKey: tableKeys.link(businessId),
    mutationFn: (input: CreateTableGroupRequest) => {
      const manager = options.manager ?? defaultSession;
      const client = options.client ?? createAuthenticatedClient(manager);
      return attempt(JSON.stringify(input), undefined, (idempotencyKey) =>
        manager.withSessionRetry(
          () =>
            client.post<TableGroupResponse>("/v1/table-groups", input, {
              idempotencyKey,
            }),
          { method: "POST", idempotencyKey },
        ),
      );
    },
    onSuccess: ({ bill }) => {
      if (businessId && bill)
        reconcileBillUpdated(queryClient, businessId, {
          bill,
          previousTableId: null,
        });
    },
    // Also after a conflict, so the next attempt sends what is really there.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: tableKeys.all(businessId) }),
        queryClient.invalidateQueries({ queryKey: billKeys.all(businessId) }),
      ]),
  });
}
