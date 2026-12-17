/*
 * Detach-barcode mutation hook (Web PLAN 3.1k).
 *
 * `DELETE /v1/products/{productId}/barcodes/{code}` detaches one barcode
 * from a product. OWNER/CASHIER only; the backend enforces role and access
 * level (403/404 otherwise) and the hook does not decide. On success it
 * returns the product with its updated `barcodes[]`, and invalidates every
 * product cache entry for the business so lists and details refetch. It
 * issues no tokens, so it calls the backend directly with the
 * session-authenticated client, and as a mutation without an idempotency
 * key it is never auto-replayed.
 */
"use client";

import {
  mutationOptions,
  useMutation,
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

export interface DetachProductBarcodeOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface DetachProductBarcodeInput {
  productId: string;
  code: string;
}

export function detachProductBarcodeMutationOptions(
  options: DetachProductBarcodeOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: menuKeys.products.barcodes.detach(options.businessId ?? null),
    mutationFn: ({ productId, code }: DetachProductBarcodeInput) =>
      client.delete<Product>(`/v1/products/${productId}/barcodes/${code}`),
  });
}

export function useDetachProductBarcode(
  options: DetachProductBarcodeOptions = {},
) {
  const queryClient = useQueryClient();
  return useMutation({
    ...detachProductBarcodeMutationOptions(options),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: menuKeys.products.all(options.businessId ?? null),
      });
    },
  });
}
