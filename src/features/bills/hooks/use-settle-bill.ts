/*
 * Turns the payment draft into backend writes. The backend has no single
 * "settle" endpoint, so one button becomes a short sequence:
 *
 *   1. record each payment part
 *   2. close the bill, when asked
 *   3. create the receipt snapshot, when asked
 *
 * A finished payment is reported at once (`onRecorded`) so the caller drops it
 * from the draft: pressing the button again after a failure continues with the
 * rest. Cash above a full payment stays on the bill as credit when the table
 * stays open; the backend uses it for later items and returns it on close.
 * Money is already recorded when the receipt step runs, so a receipt
 * failure is returned instead of thrown.
 */
"use client";

import { useState } from "react";
import {
  useMutation,
  useQueryClient,
  type MutationFunctionContext,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import { createReplayGuard } from "@/lib/api/replay-guard";
import type { Bill, Receipt } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { createReceiptMutationOptions } from "@/features/receipts/hooks/use-create-receipt";
import { tableKeys } from "@/features/tables/keys";
import { billKeys } from "../keys";
import type { DraftPayment } from "../payment-draft";
import { reconcileBillUpdated } from "../realtime";
import { closeBillMutationOptions } from "./use-close-bill";
import {
  recordBillPaymentMutationOptions,
  type CashSettlement,
} from "./use-record-bill-payment";

export interface SettleBillOptions {
  businessId: string | null;
  client?: ApiClient;
  manager?: SessionManager;
}

export interface SettleBillInput {
  bill: Bill;
  payments: readonly DraftPayment[];
  close: boolean;
  print: boolean;
  onRecorded?: (paymentId: string) => void;
}

export interface SettleBillResult {
  bill: Bill;
  receipt: Receipt | null;
  receiptFailed: boolean;
}

export function useSettleBill(options: SettleBillOptions) {
  const queryClient = useQueryClient();
  const { businessId } = options;
  const [attempt] = useState(createReplayGuard);
  // The first choice per payment stays: a retry must send the same body.
  const [settlements] = useState(() => new Map<string, CashSettlement>());

  return useMutation({
    mutationKey: [...billKeys.all(businessId), "settle"],
    mutationFn: async (
      input: SettleBillInput,
      context: MutationFunctionContext,
    ): Promise<SettleBillResult> => {
      const manager = options.manager ?? defaultSession;
      const client = options.client ?? createAuthenticatedClient(manager);
      const requestOptions = { client, manager, businessId };
      const record =
        recordBillPaymentMutationOptions(requestOptions).mutationFn!;
      const closeBill = closeBillMutationOptions(requestOptions).mutationFn!;
      const createReceipt =
        createReceiptMutationOptions(requestOptions).mutationFn!;

      let bill = input.bill;
      const publish = (next: Bill) => {
        bill = next;
        if (businessId)
          reconcileBillUpdated(queryClient, businessId, {
            bill: next,
            previousTableId: null,
          });
      };

      for (const payment of input.payments) {
        // A guest who pays only a part takes the change; as credit it would
        // lower what the others still have to pay.
        const cashSettlement =
          settlements.get(payment.id) ??
          (!input.close && payment.amountKurus >= bill.remainingTotalKurus
            ? "KEEP_AS_CREDIT"
            : "RETURN_CHANGE");
        settlements.set(payment.id, cashSettlement);
        publish(
          await attempt(
            `pay:${bill.id}:${payment.id}`,
            bill.version,
            (idempotencyKey, version) =>
              record(
                {
                  billId: bill.id,
                  method: payment.method,
                  amountKurus: payment.amountKurus,
                  ...(payment.method === "CASH" && {
                    cashSettlement,
                    tenderedKurus: payment.tenderedKurus ?? undefined,
                  }),
                  idempotencyKey,
                  version,
                },
                context,
              ),
          ),
        );
        input.onRecorded?.(payment.id);
      }

      if (input.close)
        publish(
          await attempt(
            `close:${bill.id}`,
            bill.version,
            (idempotencyKey, version) =>
              closeBill({ billId: bill.id, idempotencyKey, version }, context),
          ),
        );

      if (!input.print) return { bill, receipt: null, receiptFailed: false };
      try {
        // A payment slip exists only for a closed bill.
        const kind = bill.status === "CLOSED" ? "PAYMENT_SLIP" : "BILL_SUMMARY";
        const receipt = await attempt(
          `receipt:${bill.id}:${kind}:${bill.version}`,
          undefined,
          (idempotencyKey) =>
            createReceipt({ billId: bill.id, kind, idempotencyKey }, context),
        );
        return { bill, receipt, receiptFailed: false };
      } catch {
        return { bill, receipt: null, receiptFailed: true };
      }
    },
    // Also after a failure: recorded parts and conflicts must become visible.
    // Closing a shared bill also ends its table group.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: billKeys.all(businessId) }),
        queryClient.invalidateQueries({ queryKey: tableKeys.all(businessId) }),
      ]),
  });
}
