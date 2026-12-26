/* The cart limits, what is sent and when an order stops being polled. */
import { describe, expect, it } from "vitest";
import { isOrderSettled, type GuestOrder } from "@/features/guest/api";
import {
  cartItems,
  changeQuantity,
  MAX_QUANTITY,
} from "@/features/guest/components/order-cart";

describe("cart", () => {
  it("keeps quantities inside the limits and sends no price", () => {
    let cart = changeQuantity({}, "a", 99);
    expect(cart.a?.quantity).toBe(MAX_QUANTITY);
    expect(cartItems(cart)).toEqual([
      { productId: "a", quantity: MAX_QUANTITY },
    ]);
    cart = changeQuantity(cart, "a", -MAX_QUANTITY);
    expect(cart).toEqual({});
  });
});

describe("isOrderSettled", () => {
  const order = {
    status: "ACCEPTED",
    phase: "SERVED",
    totalKurus: 100,
    paidKurus: 0,
  } as GuestOrder;

  it("keeps polling an unpaid served order", () => {
    expect(isOrderSettled(order)).toBe(false);
    expect(isOrderSettled({ ...order, paidKurus: 100 })).toBe(true);
    expect(isOrderSettled({ ...order, status: "REJECTED" })).toBe(true);
  });
});
