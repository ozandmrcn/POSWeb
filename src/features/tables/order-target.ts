/*
 * What the order and payment screens work on. The id in `/tables/{id}/order`
 * and `/tables/{id}/pay` is normally a table. Counter and takeaway sales have
 * no table, so two other forms share the same routes:
 *
 * - `new-counter` / `new-takeaway`: a sale that exists only once it is saved,
 *   like a free table, so a sale that was only looked at leaves no empty bill;
 * - `sale-{billId}`: an open bill without a table.
 */
import { billTableIds } from "@/features/bills/bill-display";
import type { Bill } from "@/lib/api/types";

export type SaleType = "COUNTER" | "TAKEAWAY";

export type OrderTarget =
  | { kind: "table"; tableId: string }
  | { kind: "newSale"; billType: SaleType }
  | { kind: "sale"; billId: string };

const SALE_PREFIX = "sale-";
const NEW_SALES: Readonly<Record<string, SaleType>> = {
  "new-counter": "COUNTER",
  "new-takeaway": "TAKEAWAY",
};

export function parseOrderTarget(routeId: string): OrderTarget {
  const billType = NEW_SALES[routeId];
  if (billType) return { kind: "newSale", billType };
  return routeId.startsWith(SALE_PREFIX)
    ? { kind: "sale", billId: routeId.slice(SALE_PREFIX.length) }
    : { kind: "table", tableId: routeId };
}

export const newSaleRouteId = (billType: SaleType) =>
  billType === "COUNTER" ? "new-counter" : "new-takeaway";

export const saleRouteId = (billId: string) => `${SALE_PREFIX}${billId}`;

/** A sale that was moved onto a table is shown by that table instead. */
export const isSaleBill = (bill: Bill) => billTableIds(bill).length === 0;

export const saleTypeOf = (bill: Bill): SaleType =>
  bill.billType === "TAKEAWAY" ? "TAKEAWAY" : "COUNTER";

/** "Takeaway", or "Takeaway · Ada" when the bill carries a customer name. */
export function saleName(bill: Bill, typeName: string): string {
  const label: unknown = bill.label;
  return typeof label === "string" && label.trim()
    ? `${typeName} · ${label.trim()}`
    : typeName;
}
