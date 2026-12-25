/*
 * Shareable code preview hook (Web PLAN 27.1).
 *
 * POST /v1/share-codes/preview decodes a code and returns the counts and item
 * list that would be created/skipped, without writing anything. `INVALID_SHARE_CODE`
 * and `SHARE_CODE_KIND_MISMATCH` arrive as `400` and are mapped by the UI.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type {
  ShareCodePreviewRequest,
  ShareCodePreviewResponse,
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

export function usePreviewShareCode(options: ShareCodeHookOptions = {}) {
  const client = getClient(options);
  const queryClient = useQueryClient();
  const businessId = options.businessId ?? null;
  return useMutation(
    mutationOptions({
      mutationKey: shareCodeKeys.preview(businessId),
      mutationFn: (input: ShareCodePreviewRequest) =>
        client.post<ShareCodePreviewResponse>("/v1/share-codes/preview", input),
      onSuccess: () =>
        queryClient.invalidateQueries({
          queryKey: shareCodeKeys.all(businessId),
        }),
    }),
  );
}
