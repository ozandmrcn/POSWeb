/*
 * Where an order goes when a user opens its detail (Web PLAN 22.3), and where
 * a notification points: the Orders list with that order marked.
 *
 * - A table bill (or a bill moved onto a table) goes to that table's order screen.
 * - A counter or takeaway bill has no table, so it uses the `sale-{id}` route the
 *   order entry screen also accepts.
 */
import { billTableIds } from "@/features/bills/bill-display";
import { saleRouteId } from "@/features/tables/order-target";
import type { Bill } from "@/lib/api/types";

function orderDetailPath(
  billId: string,
  tableId: string | null | undefined,
): string {
  return `/tables/${tableId || saleRouteId(billId)}/order`;
}

/** The Orders list, scrolled to and highlighting one order. */
export function orderListPath(billId: string): string {
  return `/orders?order=${encodeURIComponent(billId)}`;
}

export function getOrderDetailPath(bill: Bill): string {
  return orderDetailPath(bill.id, billTableIds(bill)[0]);
}
