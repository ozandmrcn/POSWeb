/*
 * Separates linked tables (backend 18.6):
 * `POST /v1/table-groups/{groupId}/unlink` with the group version of the
 * confirmed preview as `If-Match`. The backend returns every table's own
 * products; the client only names the table that keeps the rest.
 */
"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { billKeys } from "@/features/bills/keys";
import { reconcileBillUpdated } from "@/features/bills/realtime";
import { createReplayGuard } from "@/lib/api/replay-guard";
import type {
  UnlinkTableGroupRequest,
  UnlinkTableGroupResponse,
} from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
} from "@/lib/session/session";
import { tableKeys } from "../keys";
import type { TableGroupMutationOptions } from "./use-link-tables";

export interface UnlinkTablesInput extends UnlinkTableGroupRequest {
  groupId: string;
  version: number;
}

export function useUnlinkTables(options: TableGroupMutationOptions) {
  const queryClient = useQueryClient();
  const { businessId } = options;
  const [attempt] = useState(createReplayGuard);

  return useMutation({
    mutationKey: tableKeys.unlink(businessId),
    mutationFn: ({ groupId, keepTableId, version }: UnlinkTablesInput) => {
      const manager = options.manager ?? defaultSession;
      const client = options.client ?? createAuthenticatedClient(manager);
      return attempt(
        `${groupId}:${keepTableId}`,
        version,
        (idempotencyKey, ifMatch) =>
          manager.withSessionRetry(
            () =>
              client.post<UnlinkTableGroupResponse>(
                `/v1/table-groups/${groupId}/unlink`,
                { keepTableId },
                { idempotencyKey, ifMatch },
              ),
            { method: "POST", idempotencyKey, ifMatch },
          ),
      );
    },
    onSuccess: ({ bills }) => {
      if (!businessId) return;
      for (const bill of bills)
        reconcileBillUpdated(queryClient, businessId, {
          bill,
          previousTableId: null,
        });
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: tableKeys.all(businessId) }),
        queryClient.invalidateQueries({ queryKey: billKeys.all(businessId) }),
      ]),
  });
}
