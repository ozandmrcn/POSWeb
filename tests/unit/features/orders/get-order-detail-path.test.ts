/*
 * getOrderDetailPath (Web PLAN 22.3): every link into an order detail uses
 * this one helper, so the /orders list and a future notification resolve to
 * the same route.
 */
import { describe, expect, it } from "vitest";
import { getOrderDetailPath } from "@/features/orders/get-order-detail-path";
import type { Bill } from "@/lib/api/types";

function bill(overrides: Partial<Bill>): Bill {
  return {
    id: "bill-1",
    status: "OPEN",
    billType: "DINE_IN",
    orderPhase: "OPEN_ORDER",
    currency: "TRY",
    items: [],
    subtotalKurus: 0,
    totalKurus: 0,
    remainingTotalKurus: 0,
    version: 1,
    ...overrides,
  } as Bill;
}

describe("getOrderDetailPath", () => {
  it("points a table bill at that table's order screen", () => {
    expect(getOrderDetailPath(bill({ tableIds: ["table-42"] }))).toBe(
      "/tables/table-42/order",
    );
  });

  it("falls back to the sale route for a counter bill", () => {
    expect(
      getOrderDetailPath(bill({ billType: "COUNTER", tableIds: [] })),
    ).toBe("/tables/sale-bill-1/order");
  });

  it("falls back to the sale route for a takeaway bill", () => {
    expect(
      getOrderDetailPath(bill({ billType: "TAKEAWAY", tableIds: [] })),
    ).toBe("/tables/sale-bill-1/order");
  });

  it("prefers the first table of a linked group", () => {
    expect(getOrderDetailPath(bill({ tableIds: ["a", "b"] }))).toBe(
      "/tables/a/order",
    );
  });
});
