/*
 * What every table would have after separating (backend 18.7):
 * `GET /v1/table-groups/{groupId}/unlink-preview?keepTableId=`. The split is
 * the backend's calculation, so it is asked again whenever the group or its
 * bill changes: both versions are part of the key.
 */
"use client";

import { useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { UnlinkPreview } from "@/lib/api/types";
import { retryUnlessRefused } from "@/lib/query/retry-unless-refused";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { tableKeys, type UnlinkPreviewParams } from "../keys";

export interface GetUnlinkPreviewOptions extends UnlinkPreviewParams {
  businessId: string | null;
  enabled?: boolean;
  client?: ApiClient;
  manager?: SessionManager;
}

export function useGetUnlinkPreview(options: GetUnlinkPreviewOptions) {
  const {
    businessId,
    groupId,
    groupVersion,
    billVersion,
    keepTableId,
    enabled = true,
  } = options;
  return useQuery({
    queryKey: tableKeys.unlinkPreview(businessId, {
      groupId,
      groupVersion,
      billVersion,
      keepTableId,
    }),
    queryFn: ({ signal }) => {
      const manager = options.manager ?? defaultSession;
      const client = options.client ?? createAuthenticatedClient(manager);
      return manager.withSessionRetry(
        () =>
          client.get<UnlinkPreview>(
            `/v1/table-groups/${groupId}/unlink-preview`,
            { query: { keepTableId }, signal },
          ),
        { method: "GET" },
      );
    },
    retry: retryUnlessRefused,
    // The amounts are confirmed by the user, so never show remembered ones.
    staleTime: 0,
    gcTime: 0,
    enabled: Boolean(businessId) && enabled,
  });
}
