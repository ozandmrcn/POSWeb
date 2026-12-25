/*
 * Shareable code import hook (Web PLAN 27.1).
 *
 * POST /v1/share-codes/import writes the encoded items atomically. The caller
 * owns the `Idempotency-Key` (one per import intent) and passes it through the
 * mutation variables so retries replay the first result. On success the target
 * feature's cache (tables/areas/categories/products) is invalidated.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type {
  ShareCodeImportRequest,
  ShareCodeImportResponse,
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

export interface ImportShareCodeVariables {
  input: ShareCodeImportRequest;
  idempotencyKey: string;
}

function getClient(options: ShareCodeHookOptions): ApiClient {
  return (
    options.client ??
    createAuthenticatedClient(options.manager ?? defaultSession)
  );
}

export function useImportShareCode(
  options: ShareCodeHookOptions = {},
  invalidateKeys: readonly unknown[] = [],
) {
  const client = getClient(options);
  const queryClient = useQueryClient();
  const businessId = options.businessId ?? null;
  return useMutation(
    mutationOptions({
      mutationKey: shareCodeKeys.import(businessId),
      mutationFn: (variables: ImportShareCodeVariables) =>
        client.post<ShareCodeImportResponse>(
          "/v1/share-codes/import",
          variables.input,
          {
            idempotencyKey: variables.idempotencyKey,
          },
        ),
      onSuccess: () => {
        queryClient.invalidateQueries({
          queryKey: shareCodeKeys.all(businessId),
        });
        for (const key of invalidateKeys) {
          queryClient.invalidateQueries({
            queryKey: key as readonly unknown[],
          });
        }
      },
    }),
  );
}
