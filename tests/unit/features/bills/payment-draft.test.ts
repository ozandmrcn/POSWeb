/* Payment draft rules: which amount a tap means, and when it is refused. */
import { describe, expect, it } from "vitest";
import {
  EMPTY_PAYMENT_DRAFT,
  addPayment,
  buildPayableLines,
  draftedChangeKurus,
  draftedKurus,
  dueKurus,
  openUnits,
  paidLineIds,
  setMark,
  setSplit,
  type PaymentDraft,
} from "@/features/bills/payment-draft";
import type { Bill } from "@/lib/api/types";

function bill(overrides: object = {}) {
  return {
    totalKurus: 47200,
    discounts: [],
    items: [
      { id: "tea", productName: "Tea", quantity: 1, lineTotalKurus: 5200 },
      { id: "salep", productName: "Salep", quantity: 3, lineTotalKurus: 42000 },
    ],
    ...overrides,
  } as unknown as Bill;
}
const lines = buildPayableLines(bill());
const [tea, salep] = lines as [(typeof lines)[0], (typeof lines)[0]];
const add = (
  draft: PaymentDraft,
  left: number,
  method: "CASH" | "CARD",
  typedKurus: number | null = null,
) =>
  addPayment(draft, {
    id: `p${draft.payments.length}`,
    method,
    dueKurus: dueKurus(draft, lines, left),
    typedKurus,
  });

describe("payment draft", () => {
  it("takes everything that is left when nothing is chosen", () => {
    const paid = add(EMPTY_PAYMENT_DRAFT, 47200, "CASH")!;
    expect(paid.payments[0]).toMatchObject({
      method: "CASH",
      amountKurus: 47200,
      tenderedKurus: null,
    });
  });

  it("pays marked products first and leaves the others open", () => {
    const marked = setMark(EMPTY_PAYMENT_DRAFT, tea, 1);
    const paid = add(marked, 47200, "CARD")!;
    expect(draftedKurus(paid)).toBe(5200);
    expect(openUnits(paid, tea)).toBe(0);
    expect(openUnits(paid, salep)).toBe(3);
    expect(paid.marks).toEqual({});
  });

  it("adds up exactly when units of one line are paid separately", () => {
    const [odd] = buildPayableLines(
      bill({
        totalKurus: 1000,
        items: [{ id: "x", quantity: 3, lineTotalKurus: 1000 }],
      }),
    );
    let draft = EMPTY_PAYMENT_DRAFT;
    let left = 1000;
    for (let index = 0; index < 3; index += 1) {
      draft = setMark(draft, odd!, 1);
      draft = addPayment(draft, {
        id: `${index}`,
        method: "CARD",
        dueKurus: dueKurus(draft, [odd!], left),
        typedKurus: null,
      })!;
      left = 1000 - draftedKurus(draft);
    }
    expect(left).toBe(0);
  });

  it("spreads line and whole-bill discounts over the products", () => {
    const discounted = buildPayableLines(
      bill({
        totalKurus: 20000,
        discounts: [
          { billItemId: "salep", appliedAmountKurus: 7200 },
          { billItemId: null, appliedAmountKurus: 20000 },
        ],
      }),
    );
    expect(discounted.map((line) => line.shareKurus)).toEqual([2600, 17400]);
  });

  it("accepts more only in cash and records it as tendered", () => {
    expect(add(EMPTY_PAYMENT_DRAFT, 47200, "CARD", 50000)).toBeNull();
    expect(
      add(EMPTY_PAYMENT_DRAFT, 47200, "CASH", 50000)!.payments[0],
    ).toMatchObject({ amountKurus: 47200, tenderedKurus: 50000 });
    // Only the cash above its amount is change, summed over all payments.
    const first = add(
      setMark(EMPTY_PAYMENT_DRAFT, tea, 1),
      47200,
      "CASH",
      6000,
    )!;
    expect(draftedChangeKurus(first)).toBe(800);
    const second = add(first, 42000, "CARD", 2000)!;
    expect(draftedChangeKurus(add(second, 40000, "CASH", 50000)!)).toBe(10800);
    expect(add(EMPTY_PAYMENT_DRAFT, 47200, "CASH", 0)).toBeNull();
    expect(add(EMPTY_PAYMENT_DRAFT, 0, "CASH", 100)).toBeNull();
  });

  it("does not mark products paid for a smaller typed amount", () => {
    const paid = add(
      setMark(EMPTY_PAYMENT_DRAFT, tea, 1),
      47200,
      "CASH",
      1000,
    )!;
    expect(paid.payments[0]!.amountKurus).toBe(1000);
    expect(openUnits(paid, tea)).toBe(1);
  });

  it("splits equally until the last person pays the rest", () => {
    let draft = setSplit(EMPTY_PAYMENT_DRAFT, 3);
    let left = 1000;
    const amounts: number[] = [];
    while (left > 0) {
      draft = add(draft, left, "CARD")!;
      amounts.push(draft.payments.at(-1)!.amountKurus);
      left = 1000 - draftedKurus(draft);
    }
    expect(amounts).toEqual([334, 333, 333]);
  });
});

describe("paid lines", () => {
  /** A line id as the backend makes it: a UUIDv7 of that second. */
  const idAt = (second: number) => {
    const time = (second * 1000).toString(16).padStart(12, "0");
    return `${time.slice(0, 8)}-${time.slice(8)}-7000-8000-000000000000`;
  };
  const paidAt = (
    lineSeconds: number[],
    payments: [second: number, amount: number, credit?: number][],
    { remaining = 1, credit = 0, voided = false } = {},
  ) => {
    const value = {
      totalKurus: lineSeconds.length * 100,
      remainingTotalKurus: remaining,
      unappliedPaymentKurus: credit,
      discounts: [],
      items: lineSeconds.map((second) => ({
        id: idAt(second),
        productName: "Tea",
        quantity: 1,
        lineTotalKurus: 100,
      })),
      payments: payments.map(([second, amountKurus, kept = 0]) => ({
        amountKurus,
        unappliedPaymentKurus: kept,
        createdAt: new Date(second * 1000).toISOString(),
        voidedAt: voided ? "2026-01-01T00:00:00.000Z" : null,
      })),
    } as unknown as Bill;
    const paid = paidLineIds(value, buildPayableLines(value));
    return lineSeconds.filter((second) => paid.has(idAt(second)));
  };

  it.each([
    ["only the lines before a full payment", [1, 2, 9], [[5, 200]], [1, 2]],
    [
      "parts that reach the total together",
      [1, 2, 9],
      [
        [4, 50],
        [5, 150],
      ],
      [1, 2],
    ],
    ["nothing for a part payment", [1, 2], [[5, 100]], []],
    [
      "later lines from the change, in order",
      [1, 7, 8, 9],
      [[5, 100, 250]],
      [1, 7, 8],
    ],
    [
      "a second full payment after more orders",
      [1, 7, 9],
      [
        [5, 100],
        [8, 100],
      ],
      [1, 7],
    ],
  ] as [string, number[], [number, number, number?][], number[]][])(
    "marks %s",
    (_name, lineSeconds, payments, expected) =>
      expect(paidAt(lineSeconds, payments)).toEqual(expected),
  );

  it("ignores voided payments and marks everything when nothing is left", () => {
    expect(paidAt([1, 9], [[5, 100]], { voided: true })).toEqual([]);
    expect(
      paidAt([1, 9], [[5, 100, 300]], { remaining: 0, credit: 200 }),
    ).toEqual([1, 9]);
  });
});
