/*
 * Live order tracking list (Web PLAN 22.2). `GET /v1/bills?status=OPEN` with
 * every page, read with the session retry like the other reads. The page
 * groups the bills by `orderPhase` for its filter chips and advances a bill
 * with `useUpdateBillOrderPhase`; the HTTP response stays the source of truth.
 */
"use client";

import { useListBills } from "@/features/bills/hooks/use-list-bills";
import { ALL_PAGES } from "@/lib/api/all-pages";
import type { Bill } from "@/lib/api/types";

export type OrderPhase = NonNullable<Bill["orderPhase"]>;

export const ORDER_PHASES: readonly OrderPhase[] = [
  "OPEN_ORDER",
  "PREPARING",
  "READY",
  "SERVED",
];

const PHASE_LABEL: Record<OrderPhase, string> = {
  OPEN_ORDER: "open",
  PREPARING: "preparing",
  READY: "ready",
  SERVED: "served",
};

export function phaseLabelKey(phase: OrderPhase): string {
  return `phase.${PHASE_LABEL[phase]}`;
}

export function useOpenOrders(
  options: { businessId?: string | null; enabled?: boolean } = {},
) {
  return useListBills({
    businessId: options.businessId,
    enabled: options.enabled,
    status: "OPEN",
    limit: ALL_PAGES,
  });
}

export function ordersByPhase(
  bills: readonly Bill[],
): Record<OrderPhase, Bill[]> {
  const grouped: Record<OrderPhase, Bill[]> = {
    OPEN_ORDER: [],
    PREPARING: [],
    READY: [],
    SERVED: [],
  };
  for (const bill of bills) grouped[bill.orderPhase]?.push(bill);
  return grouped;
}
