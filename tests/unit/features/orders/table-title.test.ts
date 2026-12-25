/* A bare table number needs the word "Table"; a real name does not. */
import { describe, expect, it } from "vitest";
import { orderListPath } from "@/features/orders/get-order-detail-path";
import { isTableNumber } from "@/features/orders/table-title";

describe("isTableNumber", () => {
  it.each(["3", "12", "B4", "Ç2"])("treats %s as a number", (name) => {
    expect(isTableNumber(name)).toBe(true);
  });

  it.each(["Masa 3", "Terrace 4", "VIP"])("leaves %s alone", (name) => {
    expect(isTableNumber(name)).toBe(false);
  });
});

describe("orderListPath", () => {
  it("points at the Orders list with the order marked", () => {
    expect(orderListPath("bill-1")).toBe("/orders?order=bill-1");
  });
});
