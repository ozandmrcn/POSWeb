/*
 * Where an order goes when a user opens its detail (Web PLAN 22.3). Both the
 * /orders list and a future notification click use this one helper, so they
 * always land on the same route.
 *
 * - A table bill (or a bill moved onto a table) goes to that table's order screen.
 * - A counter or takeaway bill has no table, so it uses the `sale-{id}` route the
 *   order entry screen also accepts.
 */
import { billTableIds } from "@/features/bills/bill-display";
import { saleRouteId } from "@/features/tables/order-target";
import type { Bill } from "@/lib/api/types";

export function getOrderDetailPath(bill: Bill): string {
  const tableId = billTableIds(bill)[0];
  if (tableId) return `/tables/${tableId}/order`;
  return `/tables/${saleRouteId(bill.id)}/order`;
}
