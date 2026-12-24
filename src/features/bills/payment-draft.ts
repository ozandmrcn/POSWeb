/*
 * Local draft of the payment screen. Nothing here reaches the backend until
 * the user presses one of the save buttons.
 *
 * The backend records amounts, not which products a payment was for. The
 * products are therefore only a way to choose an amount: marking the teas
 * suggests their price, and the server still decides whether it fits. Amounts
 * shown from this file are suggestions; balances come from the bill.
 */
import type { Bill } from "@/lib/api/types";

export const PAYMENT_METHODS = [
  "CASH",
  "CARD",
  "MEAL_VOUCHER",
  "OTHER",
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export interface PayableLine {
  id: string;
  name: string;
  note: string | null;
  quantity: number;
  /** Share of the bill total after discounts, in kurus. */
  shareKurus: number;
}

export interface DraftPayment {
  /** Also identifies the request, so a retry cannot pay twice. */
  id: string;
  method: PaymentMethod;
  amountKurus: number;
  /** Cash handed over when it is more than the amount, otherwise null. */
  tenderedKurus: number | null;
  units: Readonly<Record<string, number>>;
}

export interface PaymentDraft {
  payments: readonly DraftPayment[];
  /** Marked units per bill line that the next payment will cover. */
  marks: Readonly<Record<string, number>>;
  /** People still to pay in an equal split. */
  split: number | null;
}

export const EMPTY_PAYMENT_DRAFT: PaymentDraft = {
  payments: [],
  marks: {},
  split: null,
};

export function buildPayableLines(bill: Bill): PayableLine[] {
  const nets = bill.items.map((item) =>
    Math.max(
      item.lineTotalKurus -
        bill.discounts
          .filter((discount) => (discount.billItemId as unknown) === item.id)
          .reduce((sum, discount) => sum + discount.appliedAmountKurus, 0),
      0,
    ),
  );
  const netTotal = nets.reduce((sum, net) => sum + net, 0);
  return bill.items.map((item, index) => ({
    id: item.id,
    name: item.productName,
    note: typeof item.note === "string" ? item.note : null,
    quantity: item.quantity,
    // Spreads a whole-bill discount over the lines.
    shareKurus:
      netTotal === 0
        ? 0
        : Math.floor((nets[index]! * bill.totalKurus) / netTotal),
  }));
}

/** Price of `units` more units after `before`; whole lines add up exactly. */
function unitsKurus(line: PayableLine, before: number, units: number): number {
  const upTo = (count: number) =>
    Math.floor((line.shareKurus * count) / line.quantity);
  return upTo(before + units) - upTo(before);
}

export function draftedKurus(draft: PaymentDraft): number {
  return draft.payments.reduce((sum, payment) => sum + payment.amountKurus, 0);
}

/** Change of the cash payments that are prepared but not saved yet. */
export function draftedChangeKurus(draft: PaymentDraft): number {
  return draft.payments.reduce(
    (sum, payment) =>
      sum + Math.max((payment.tenderedKurus ?? 0) - payment.amountKurus, 0),
    0,
  );
}

export function coveredUnits(draft: PaymentDraft, lineId: string): number {
  return draft.payments.reduce(
    (sum, payment) => sum + (payment.units[lineId] ?? 0),
    0,
  );
}

export function openUnits(draft: PaymentDraft, line: PayableLine): number {
  return Math.max(line.quantity - coveredUnits(draft, line.id), 0);
}

export function setMark(
  draft: PaymentDraft,
  line: PayableLine,
  units: number,
): PaymentDraft {
  const marks = { ...draft.marks };
  const next = Math.min(Math.max(units, 0), openUnits(draft, line));
  if (next === 0) delete marks[line.id];
  else marks[line.id] = next;
  return { ...draft, marks, split: null };
}

export function setSplit(
  draft: PaymentDraft,
  split: number | null,
): PaymentDraft {
  return { ...draft, marks: {}, split };
}

/** What the next payment takes when no amount is typed. */
export function dueKurus(
  draft: PaymentDraft,
  lines: readonly PayableLine[],
  leftKurus: number,
): number {
  if (lines.some((line) => draft.marks[line.id])) {
    const everythingMarked = lines.every(
      (line) => (draft.marks[line.id] ?? 0) === openUnits(draft, line),
    );
    // Rounding leftovers belong to whoever pays last.
    if (everythingMarked) return leftKurus;
    const marked = lines.reduce(
      (sum, line) =>
        sum +
        unitsKurus(
          line,
          coveredUnits(draft, line.id),
          draft.marks[line.id] ?? 0,
        ),
      0,
    );
    return Math.min(marked, leftKurus);
  }
  if (draft.split) return Math.ceil(leftKurus / draft.split);
  return leftKurus;
}

/**
 * Adds a payment, or returns null when the amount does not fit. Only cash may
 * be more than what is due: the rest is change for the customer.
 */
export function addPayment(
  draft: PaymentDraft,
  input: {
    id: string;
    method: PaymentMethod;
    dueKurus: number;
    typedKurus: number | null;
  },
): PaymentDraft | null {
  const { method, typedKurus } = input;
  const due = input.dueKurus;
  if (due <= 0 || typedKurus === 0) return null;
  const typed = typedKurus ?? due;
  if (typed > due && method !== "CASH") return null;
  const payment: DraftPayment = {
    id: input.id,
    method,
    amountKurus: Math.min(typed, due),
    tenderedKurus: typed > due ? typed : null,
    // A smaller typed amount does not pay for the marked products.
    units: typed >= due ? draft.marks : {},
  };
  return {
    payments: [...draft.payments, payment],
    marks: {},
    split: draft.split && draft.split > 2 ? draft.split - 1 : null,
  };
}

export function removePayment(draft: PaymentDraft, id: string): PaymentDraft {
  return {
    ...draft,
    payments: draft.payments.filter((payment) => payment.id !== id),
  };
}
