/*
 * Saves the order draft of one table or sale. The backend has no single "save order"
 * endpoint, so one user intent becomes a short sequence:
 *
 *   1. open the bill, only when there is none yet
 *   2. add the new products
 *   3. add back the rest of lines that must be split
 *   4. remove the taken-off lines in one atomic call
 *
 * Additions run before removals so a failure can never lose items, and so a
 * partly paid bill does not drop below its paid amount halfway through. Every
 * finished step is taken out of the draft at once (`onProgress`), therefore
 * pressing Save again after a failure continues instead of ordering twice.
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
import type { Bill } from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { addBillItemMutationOptions } from "@/features/bills/hooks/use-add-bill-item";
import { bulkRemoveBillItemsMutationOptions } from "@/features/bills/hooks/use-bulk-remove-bill-items";
import { openBillMutationOptions } from "@/features/bills/hooks/use-open-bill";
import { billKeys } from "@/features/bills/keys";
import { reconcileBillUpdated } from "@/features/bills/realtime";
import { tableKeys } from "../keys";
import {
  buildOrderLines,
  planRemoval,
  type DraftAddition,
  type OrderDraft,
} from "../order-draft";
import type { SaleType } from "../order-target";

export interface SaveTableOrderOptions {
  businessId: string | null;
  client?: ApiClient;
  manager?: SessionManager;
}

export interface SaveTableOrderInput {
  /** Null for a counter or takeaway sale, which then needs a `saleType`. */
  tableId: string | null;
  saleType?: SaleType;
  bill: Bill | null;
  draft: OrderDraft;
  /**
   * The new bill, before any product is on it. A sale has no table to find it
   * by, so without this a retry after a failure would open a second one.
   */
  onOpened?: (bill: Bill) => void;
  onProgress: (update: (draft: OrderDraft) => OrderDraft) => void;
}

function withoutAddition(draft: OrderDraft, key: string): OrderDraft {
  const additions = { ...draft.additions };
  delete additions[key];
  return { ...draft, additions };
}

export function useSaveTableOrder(options: SaveTableOrderOptions) {
  const queryClient = useQueryClient();
  const { businessId } = options;
  const [attempt] = useState(createReplayGuard);

  return useMutation({
    mutationKey: [...tableKeys.all(businessId), "saveOrder"],
    mutationFn: async (
      input: SaveTableOrderInput,
      context: MutationFunctionContext,
    ): Promise<Bill | null> => {
      const manager = options.manager ?? defaultSession;
      const client = options.client ?? createAuthenticatedClient(manager);
      const requestOptions = { client, manager, businessId };
      const openBill = openBillMutationOptions(requestOptions).mutationFn!;
      const addItem = addBillItemMutationOptions(requestOptions).mutationFn!;
      const removeItems =
        bulkRemoveBillItemsMutationOptions(requestOptions).mutationFn!;

      let bill = input.bill;
      const publish = (next: Bill) => {
        bill = next;
        if (businessId)
          reconcileBillUpdated(queryClient, businessId, {
            bill: next,
            previousTableId: null,
          });
      };
      const add = async (addition: DraftAddition, quantity: number) => {
        const target = bill!;
        const body = {
          billId: target.id,
          productId: addition.productId,
          quantity,
          note: addition.note ?? undefined,
        };
        publish(
          await attempt(
            `add:${JSON.stringify(body)}`,
            target.version,
            (idempotencyKey, version) =>
              addItem({ ...body, idempotencyKey, version }, context),
          ),
        );
      };

      const removals = buildOrderLines(bill?.items ?? [], input.draft)
        .filter((line) => line.pendingQuantity < 0)
        .map((line) => ({
          line,
          plan: planRemoval(line.items, -line.pendingQuantity),
        }));

      if (!bill) {
        publish(
          await attempt(
            `open:${input.tableId ?? input.saleType}`,
            undefined,
            (idempotencyKey) =>
              openBill(
                {
                  tableId: input.tableId ?? undefined,
                  billType: input.tableId ? "DINE_IN" : input.saleType,
                  idempotencyKey,
                },
                context,
              ),
          ),
        );
        input.onOpened?.(bill!);
      }

      for (const [key, addition] of Object.entries(input.draft.additions)) {
        await add(addition, addition.quantity);
        input.onProgress((draft) => withoutAddition(draft, key));
      }

      for (const { line, plan } of removals) {
        if (plan.readdQuantity === 0 || !line.productId) continue;
        await add(
          { ...line, productId: line.productId, quantity: plan.readdQuantity },
          plan.readdQuantity,
        );
        // The bill now holds the extra units, so more of them must go.
        input.onProgress((draft) => ({
          ...draft,
          removals: {
            ...draft.removals,
            [line.key]: -line.pendingQuantity + plan.readdQuantity,
          },
        }));
      }

      const itemIds = removals.flatMap(({ plan }) => plan.itemIds);
      if (itemIds.length > 0) {
        const target = bill!;
        publish(
          await attempt(
            `remove:${target.id}:${itemIds.join()}`,
            target.version,
            (idempotencyKey, version) =>
              removeItems(
                {
                  billId: target.id,
                  itemIds,
                  version: version ?? target.version,
                  idempotencyKey,
                },
                context,
              ),
          ),
        );
      }
      input.onProgress((draft) => ({ ...draft, removals: {} }));
      return bill;
    },
    // Also after a failure: finished steps and conflicts must become visible.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: billKeys.all(businessId) }),
        queryClient.invalidateQueries({ queryKey: tableKeys.all(businessId) }),
      ]),
  });
}
