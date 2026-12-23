/*
 * Product-by-barcode read hook (Web PLAN 3.1k).
 *
 * `GET /v1/products/by-barcode/{code}` is a tenant-scoped lookup that
 * returns the product with its `isActive` flag. It answers `404` for an
 * unknown or foreign code and `400` for a malformed GTIN. It uses the
 * session-authenticated client with `withSessionRetry` as a replayable GET
 * (one refresh + replay on 401). Disabled until a code is supplied. The key
 * slot is the active business id (null when the caller does not pass one),
 * never the barcode itself.
 */
"use client";

import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { Product } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { menuKeys } from "../keys";

export interface GetProductByBarcodeOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
  enabled?: boolean;
}

export function getProductByBarcodeQueryOptions(
  code: string,
  options: GetProductByBarcodeOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return queryOptions({
    queryKey: menuKeys.products.barcodes.lookup(
      options.businessId ?? null,
      code,
    ),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<Product>(`/v1/products/by-barcode/${code}`, { signal }),
        { method: "GET" },
      ),
  });
}

export function useGetProductByBarcode(
  code: string | null | undefined,
  options: GetProductByBarcodeOptions = {},
) {
  return useQuery({
    ...getProductByBarcodeQueryOptions(code ?? "", options),
    enabled: (options.enabled ?? true) && Boolean(code),
  });
}

/**
 * Event-driven variant for scanners: the lookup starts from a scan or Enter,
 * not from render, and shares the cache entry of the query above.
 */
export function useLookupProductByBarcode(
  options: GetProductByBarcodeOptions = {},
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (code: string) =>
      queryClient.fetchQuery({
        ...getProductByBarcodeQueryOptions(code, options),
        // An unknown barcode is an answer, not a failure worth repeating.
        retry: false,
      }),
  });
}
