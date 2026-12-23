/*
 * Order draft rules: what the waiter's taps turn into before anything is sent.
 */
import { describe, expect, it } from "vitest";
import type { BillItem } from "@/lib/api/types";
import {
  EMPTY_ORDER_DRAFT,
  addProduct,
  buildOrderLines,
  canDecrease,
  decreaseLine,
  estimatePendingKurus,
  isDraftEmpty,
  planRemoval,
  removeLine,
  setPendingNote,
  type OrderDraft,
} from "@/features/tables/order-draft";

const latte = { id: "latte", name: "Latte", unitPriceKurus: 9500 };

function item(id: string, quantity: number, extra: object = {}): BillItem {
  return {
    id,
    productId: "latte",
    productName: "Latte",
    unitPriceKurus: 9500,
    vatRatePercent: 10,
    quantity,
    note: null,
    lineTotalKurus: 9500 * quantity,
    ...extra,
  } as unknown as BillItem;
}

const only = (items: BillItem[], draft: OrderDraft) =>
  buildOrderLines(items, draft)[0]!;

describe("order draft", () => {
  it("shows an added product on top of its saved line", () => {
    const draft = addProduct(EMPTY_ORDER_DRAFT, latte);
    const lines = buildOrderLines([item("a", 2)], draft);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({
      savedQuantity: 2,
      pendingQuantity: 1,
      quantity: 3,
    });
    expect(estimatePendingKurus(lines)).toBe(9500);
  });

  it("keeps a new price on its own line", () => {
    const draft = addProduct(EMPTY_ORDER_DRAFT, {
      ...latte,
      unitPriceKurus: 9900,
    });
    expect(buildOrderLines([item("a", 1)], draft)).toHaveLength(2);
  });

  it("returns to an empty draft when a decrease is undone", () => {
    const items = [item("a", 2)];
    const less = decreaseLine(
      EMPTY_ORDER_DRAFT,
      only(items, EMPTY_ORDER_DRAFT),
    );
    expect(only(items, less).quantity).toBe(1);
    expect(isDraftEmpty(addProduct(less, latte))).toBe(true);
  });

  it("takes unsaved units off before saved ones", () => {
    const items = [item("a", 1)];
    const more = addProduct(EMPTY_ORDER_DRAFT, latte);
    const back = decreaseLine(more, only(items, more));
    expect(isDraftEmpty(back)).toBe(true);
    const less = decreaseLine(back, only(items, back));
    expect(less.removals).toEqual({ "latte|9500|": 1 });
  });

  it("removes saved and unsaved units together", () => {
    const items = [item("a", 2)];
    const more = addProduct(EMPTY_ORDER_DRAFT, latte);
    const gone = removeLine(more, only(items, more));
    expect(gone.additions).toEqual({});
    expect(only(items, gone)).toMatchObject({
      quantity: 0,
      pendingQuantity: -2,
    });
  });

  it("clamps a removal when the line shrank on another device", () => {
    const line = only([item("a", 1)], {
      additions: {},
      removals: { "latte|9500|": 3 },
    });
    expect(line.quantity).toBe(0);
  });

  it("moves only unsaved units to a note", () => {
    const more = addProduct(EMPTY_ORDER_DRAFT, latte);
    const noted = setPendingNote(more, "latte|9500|", "  no sugar ");
    const lines = buildOrderLines([item("a", 1)], noted);
    expect(lines.map((line) => [line.note, line.quantity])).toEqual([
      [null, 1],
      ["no sugar", 1],
    ]);
  });
});

describe("planRemoval", () => {
  it("prefers whole lines that match exactly", () => {
    const plan = planRemoval([item("a", 3), item("b", 2), item("c", 2)], 4);
    expect(plan).toEqual({ itemIds: ["b", "c"], readdQuantity: 0 });
  });

  it("splits with the smallest amount to add back", () => {
    expect(planRemoval([item("a", 5), item("b", 3)], 1)).toEqual({
      itemIds: ["b"],
      readdQuantity: 2,
    });
  });
});

describe("canDecrease", () => {
  const line = only([item("a", 2)], EMPTY_ORDER_DRAFT);

  it("allows a split at the same price", () => {
    expect(canDecrease(line, latte, new Set())).toBe(true);
  });

  it("refuses a split that would change the price or lose a discount", () => {
    expect(canDecrease(line, undefined, new Set())).toBe(false);
    expect(
      canDecrease(line, { ...latte, unitPriceKurus: 9900 }, new Set()),
    ).toBe(false);
    expect(canDecrease(line, latte, new Set(["a"]))).toBe(false);
  });

  it("always allows removing a whole single line", () => {
    const single = only([item("a", 1)], EMPTY_ORDER_DRAFT);
    expect(canDecrease(single, undefined, new Set(["a"]))).toBe(true);
  });
});
