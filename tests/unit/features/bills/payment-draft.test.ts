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
