/*
 * Attach-barcode mutation hook (Web PLAN 3.1k).
 *
 * `PUT /v1/products/{productId}/barcodes/{code}` attaches or updates one
 * barcode (EAN-8/UPC-A/EAN-13 with a valid check digit, or an alphanumeric
 * internal code of at most 64 characters) on a product. OWNER/CASHIER only;
 * the backend enforces role and access level (403/404 otherwise) and the
 * hook does not decide. On success it returns the product with its updated
 * `barcodes[]`, and invalidates every product cache entry for the business
 * so lists and details refetch. It issues no tokens, so it calls the
 * backend directly with the session-authenticated client, and as a mutation
 * without an idempotency key it is never auto-replayed.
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

export interface AttachProductBarcodeOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface AttachProductBarcodeInput {
  productId: string;
  code: string;
}

export function attachProductBarcodeMutationOptions(
  options: AttachProductBarcodeOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: menuKeys.products.barcodes.attach(options.businessId ?? null),
    // A scanned QR code can hold any text, for example a URL with slashes.
    mutationFn: ({ productId, code }: AttachProductBarcodeInput) =>
      client.put<Product>(
        `/v1/products/${productId}/barcodes/${encodeURIComponent(code)}`,
      ),
  });
}

export function useAttachProductBarcode(
  options: AttachProductBarcodeOptions = {},
) {
  const queryClient = useQueryClient();
  return useMutation({
    ...attachProductBarcodeMutationOptions(options),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: menuKeys.products.all(options.businessId ?? null),
      });
    },
  });
}
