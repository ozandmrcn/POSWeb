/*
 * Shareable copy/paste code export hook (Web PLAN 27.1).
 *
 * POST /v1/share-codes/export returns an opaque code plus the number of items
 * encoded. Backend authorization decides whether the role may read the kind.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type {
  ShareCodeExportRequest,
  ShareCodeExportResponse,
} from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { shareCodeKeys } from "../keys";

export interface ShareCodeHookOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

function getClient(options: ShareCodeHookOptions): ApiClient {
  return (
    options.client ??
    createAuthenticatedClient(options.manager ?? defaultSession)
  );
}

export function useExportShareCode(options: ShareCodeHookOptions = {}) {
  const client = getClient(options);
  const queryClient = useQueryClient();
  const businessId = options.businessId ?? null;
  return useMutation(
    mutationOptions({
      mutationKey: shareCodeKeys.export(businessId),
      mutationFn: (input: ShareCodeExportRequest) =>
        client.post<ShareCodeExportResponse>("/v1/share-codes/export", input),
      onSuccess: () =>
        queryClient.invalidateQueries({
          queryKey: shareCodeKeys.all(businessId),
        }),
    }),
  );
}
