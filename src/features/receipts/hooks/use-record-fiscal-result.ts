/*
 * Record fiscal result mutation hook (Web PLAN 3.1n, decision D7).
 *
 * `POST /v1/bills/{billId}/fiscal-records` records the fiscal result (OK
 * or FAILED) after a cash register print attempt for a closed bill.
 * OWNER/CASHIER only; the backend enforces role and access level (403
 * otherwise) and the hook does not decide. The schema requires an
 * `Idempotency-Key` header, so the hook generates one key per intent when
 * the caller does not supply one and reuses it on replay after a refresh.
 * It returns the `FiscalRecord` (201). On success it invalidates the
 * fiscal-records key for the bill so the ledger stays fresh. It issues no
 * tokens, so it calls the backend directly with the session-authenticated
 * client. Shapes come from `docs/openapi.json`.
 */
"use client";

import {
  mutationOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type { FiscalRecord } from "@/lib/api/types";
import { createIdempotencyKey } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { receiptKeys } from "../keys";

export interface RecordFiscalResultOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
}

export interface RecordFiscalResultInput {
  billId: string;
  vendorKey: string;
  deviceSerial: string;
  status: "OK" | "FAILED";
  issuedAt: string;
  fiscalReceiptNo?: string | null;
  zNo?: string | null;
  errorCode?: string | null;
  errorMessage?: string | null;
  idempotencyKey?: string;
}

export function recordFiscalResultMutationOptions(
  options: RecordFiscalResultOptions = {},
) {
  const manager = options.manager ?? defaultSession;
  const client = options.client ?? createAuthenticatedClient(manager);
  return mutationOptions({
    mutationKey: receiptKeys.fiscalRecords(options.businessId ?? null, ""),
    mutationFn: ({
      billId,
      vendorKey,
      deviceSerial,
      status,
      issuedAt,
      fiscalReceiptNo,
      zNo,
      errorCode,
      errorMessage,
      idempotencyKey,
    }: RecordFiscalResultInput & { idempotencyKey?: string }) => {
      const key = idempotencyKey ?? createIdempotencyKey();
      return manager.withSessionRetry(
        () =>
          client.post<FiscalRecord>(
            `/v1/bills/${billId}/fiscal-records`,
            {
              vendorKey,
              deviceSerial,
              status,
              issuedAt,
              fiscalReceiptNo,
              zNo,
              errorCode,
              errorMessage,
            },
            { idempotencyKey: key },
          ),
        { method: "POST", idempotencyKey: key },
      );
    },
  });
}

export function useRecordFiscalResult(options: RecordFiscalResultOptions = {}) {
  const queryClient = useQueryClient();
  return useMutation<FiscalRecord, Error, RecordFiscalResultInput>({
    ...recordFiscalResultMutationOptions(options),
    onSuccess: async (_data, variables) => {
      await queryClient.invalidateQueries({
        queryKey: receiptKeys.fiscalRecords(
          options.businessId ?? null,
          variables.billId,
        ),
      });
    },
  });
}
