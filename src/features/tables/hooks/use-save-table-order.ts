/*
 * Saves the order draft of one table. The backend has no single "save order"
 * endpoint, so one user intent becomes a short sequence:
 *
 *   1. open the bill, only when the table has none yet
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

import { useRef } from "react";
import {
  useMutation,
  useQueryClient,
  type MutationFunctionContext,
} from "@tanstack/react-query";
import {
  ApiError,
  createIdempotencyKey,
  type ApiClient,
} from "@/lib/api/client";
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

export interface SaveTableOrderOptions {
  businessId: string | null;
  client?: ApiClient;
  manager?: SessionManager;
}

export interface SaveTableOrderInput {
  tableId: string;
  bill: Bill | null;
  draft: OrderDraft;
  onProgress: (update: (draft: OrderDraft) => OrderDraft) => void;
}

/** A request whose outcome is unknown and must be replayed unchanged. */
interface UnknownAttempt {
  signature: string;
  idempotencyKey: string;
  version?: number;
}

function withoutAddition(draft: OrderDraft, key: string): OrderDraft {
  const additions = { ...draft.additions };
  delete additions[key];
  return { ...draft, additions };
}

export function useSaveTableOrder(options: SaveTableOrderOptions) {
  const queryClient = useQueryClient();
  const { businessId } = options;
  const unknownAttempt = useRef<UnknownAttempt | null>(null);

  /*
   * The backend compares the idempotency key with the whole request including
   * `If-Match`. After a lost response the same key must therefore be sent with
   * the same version: it then answers the first result instead of a conflict.
   */
  async function attempt(
    signature: string,
    version: number | undefined,
    send: (key: string, version: number | undefined) => Promise<Bill>,
  ): Promise<Bill> {
    const previous = unknownAttempt.current;
    const current: UnknownAttempt =
      previous?.signature === signature
        ? previous
        : { signature, idempotencyKey: createIdempotencyKey(), version };
    unknownAttempt.current = current;
    try {
      const bill = await send(current.idempotencyKey, current.version);
      unknownAttempt.current = null;
      return bill;
    } catch (error) {
      // A 4xx is a definite answer; anything else may have been applied.
      if (
        error instanceof ApiError &&
        error.status >= 400 &&
        error.status < 500
      )
        unknownAttempt.current = null;
      throw error;
    }
  }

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
          await attempt(`open:${input.tableId}`, undefined, (idempotencyKey) =>
            openBill(
              { tableId: input.tableId, billType: "DINE_IN", idempotencyKey },
              context,
            ),
          ),
        );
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
