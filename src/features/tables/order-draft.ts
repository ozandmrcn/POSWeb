/*
 * Local order draft for the table order screen. Nothing reaches the backend
 * until the user presses Save, so a table that is only looked at stays free.
 *
 * The draft never copies the bill. It only stores the difference the user
 * wants: products to add and quantities to take off existing lines. The screen
 * shows "server lines + draft", so a realtime bill update from another device
 * never has to be merged into a stale local copy.
 *
 * Backend constraints that shape this file: a bill line has a fixed quantity
 * (there is no "change quantity" endpoint), lines are removed as a whole, and
 * a re-added line is priced from the catalog of that moment.
 */
import type { BillItem, Product } from "@/lib/api/types";

/** The catalog fields the draft needs to show an unsaved line. */
export type OrderProduct = Pick<Product, "id" | "name" | "unitPriceKurus">;

export interface DraftAddition {
  productId: string;
  productName: string;
  unitPriceKurus: number;
  note: string | null;
  quantity: number;
}

export interface OrderDraft {
  additions: Record<string, DraftAddition>;
  /** Units to take off the server lines that share this key. */
  removals: Record<string, number>;
}

export interface OrderLine {
  key: string;
  productId: string | null;
  productName: string;
  unitPriceKurus: number;
  note: string | null;
  items: BillItem[];
  savedQuantity: number;
  /** Positive for unsaved additions, negative for unsaved removals. */
  pendingQuantity: number;
  quantity: number;
}

export interface RemovalPlan {
  itemIds: string[];
  /** Units to add back because only whole lines can be removed. */
  readdQuantity: number;
}

export const EMPTY_ORDER_DRAFT: OrderDraft = { additions: {}, removals: {} };

/** Backend limit for one `POST /v1/bills/{id}/items` line. */
const MAX_LINE_QUANTITY = 1000;

function textOrNull(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

/** Units are interchangeable only when product, price and note all match. */
export function orderLineKey(
  productRef: string,
  unitPriceKurus: number,
  note: string | null,
): string {
  return `${productRef}|${unitPriceKurus}|${note ?? ""}`;
}

function omit<T>(record: Record<string, T>, key: string): Record<string, T> {
  const next = { ...record };
  delete next[key];
  return next;
}

export function isDraftEmpty(draft: OrderDraft): boolean {
  return (
    Object.keys(draft.additions).length === 0 &&
    Object.keys(draft.removals).length === 0
  );
}

/** Server lines first (in bill order), then products that are only drafted. */
export function buildOrderLines(
  items: BillItem[],
  draft: OrderDraft,
): OrderLine[] {
  const lines = new Map<string, OrderLine>();
  for (const item of items) {
    const productId = textOrNull(item.productId);
    const note = textOrNull(item.note);
    const key = orderLineKey(
      productId ?? item.productName,
      item.unitPriceKurus,
      note,
    );
    const line = lines.get(key);
    if (line) {
      line.items.push(item);
      line.savedQuantity += item.quantity;
      line.quantity += item.quantity;
    } else {
      lines.set(key, {
        key,
        productId,
        productName: item.productName,
        unitPriceKurus: item.unitPriceKurus,
        note,
        items: [item],
        savedQuantity: item.quantity,
        pendingQuantity: 0,
        quantity: item.quantity,
      });
    }
  }
  for (const [key, removed] of Object.entries(draft.removals)) {
    const line = lines.get(key);
    // Another device may already have removed the line; nothing is left to do.
    if (!line) continue;
    // Clamp: the server quantity may have shrunk since the user tapped minus.
    line.pendingQuantity = -Math.min(removed, line.savedQuantity);
    line.quantity = line.savedQuantity + line.pendingQuantity;
  }
  for (const [key, addition] of Object.entries(draft.additions)) {
    const line = lines.get(key);
    if (line) {
      line.pendingQuantity += addition.quantity;
      line.quantity += addition.quantity;
    } else {
      lines.set(key, {
        key,
        productId: addition.productId,
        productName: addition.productName,
        unitPriceKurus: addition.unitPriceKurus,
        note: addition.note,
        items: [],
        savedQuantity: 0,
        pendingQuantity: addition.quantity,
        quantity: addition.quantity,
      });
    }
  }
  return [...lines.values()];
}

/** Adds one unit; a pending removal of the same line is undone first. */
export function addProduct(
  draft: OrderDraft,
  product: OrderProduct,
  note: string | null = null,
): OrderDraft {
  const key = orderLineKey(product.id, product.unitPriceKurus, note);
  if (draft.removals[key]) return undoRemoval(draft, key);
  const quantity = (draft.additions[key]?.quantity ?? 0) + 1;
  if (quantity > MAX_LINE_QUANTITY) return draft;
  return {
    ...draft,
    additions: {
      ...draft.additions,
      [key]: {
        productId: product.id,
        productName: product.name,
        unitPriceKurus: product.unitPriceKurus,
        note,
        quantity,
      },
    },
  };
}

export function undoRemoval(draft: OrderDraft, key: string): OrderDraft {
  const remaining = (draft.removals[key] ?? 0) - 1;
  return {
    ...draft,
    removals:
      remaining > 0
        ? { ...draft.removals, [key]: remaining }
        : omit(draft.removals, key),
  };
}

/** Takes one unit off; unsaved additions go before saved units. */
export function decreaseLine(draft: OrderDraft, line: OrderLine): OrderDraft {
  const addition = draft.additions[line.key];
  if (addition) {
    return {
      ...draft,
      additions:
        addition.quantity > 1
          ? {
              ...draft.additions,
              [line.key]: { ...addition, quantity: addition.quantity - 1 },
            }
          : omit(draft.additions, line.key),
    };
  }
  if (line.quantity <= 0) return draft;
  return {
    ...draft,
    removals: { ...draft.removals, [line.key]: 1 - line.pendingQuantity },
  };
}

export function removeLine(draft: OrderDraft, line: OrderLine): OrderDraft {
  return {
    additions: omit(draft.additions, line.key),
    removals:
      line.savedQuantity > 0
        ? { ...draft.removals, [line.key]: line.savedQuantity }
        : draft.removals,
  };
}

/**
 * Moves the unsaved units of a line to a new note. Saved units keep their
 * note, because the backend stores a note only when the line is created.
 */
export function setPendingNote(
  draft: OrderDraft,
  key: string,
  note: string,
): OrderDraft {
  const addition = draft.additions[key];
  const nextNote = note.trim() || null;
  if (!addition || addition.note === nextNote) return draft;
  const nextKey = orderLineKey(
    addition.productId,
    addition.unitPriceKurus,
    nextNote,
  );
  const additions = omit(draft.additions, key);
  const merged = additions[nextKey]?.quantity ?? 0;
  additions[nextKey] = {
    ...addition,
    note: nextNote,
    quantity: Math.min(addition.quantity + merged, MAX_LINE_QUANTITY),
  };
  return { ...draft, additions };
}

/**
 * Picks whole lines that cover `count` units with the smallest surplus. The
 * surplus must be added back, so an exact match is always preferred.
 */
export function planRemoval(items: BillItem[], count: number): RemovalPlan {
  // Reachable quantity -> the line ids that add up to it.
  let reachable = new Map<number, string[]>([[0, []]]);
  for (const item of items) {
    const next = new Map(reachable);
    for (const [sum, ids] of reachable) {
      const total = sum + item.quantity;
      if (!next.has(total)) next.set(total, [...ids, item.id]);
    }
    reachable = next;
  }
  const best = Math.min(...[...reachable.keys()].filter((sum) => sum >= count));
  if (!Number.isFinite(best)) {
    return { itemIds: items.map((item) => item.id), readdQuantity: 0 };
  }
  return { itemIds: reachable.get(best) ?? [], readdQuantity: best - count };
}

/**
 * Whether one more unit can be taken off. Splitting a saved line re-adds the
 * rest at today's price and without its line discount, so it is refused when
 * either would silently change what the customer pays.
 */
export function canDecrease(
  line: OrderLine,
  product: OrderProduct | undefined,
  discountedItemIds: ReadonlySet<string>,
): boolean {
  if (line.quantity <= 0) return false;
  if (line.pendingQuantity > 0) return true;
  const plan = planRemoval(line.items, 1 - line.pendingQuantity);
  if (plan.readdQuantity === 0) return true;
  return (
    product?.unitPriceKurus === line.unitPriceKurus &&
    !plan.itemIds.some((id) => discountedItemIds.has(id))
  );
}

/**
 * Display-only estimate of the unsaved difference. The backend decides the
 * real total (discounts, current prices) when the order is saved.
 */
export function estimatePendingKurus(lines: OrderLine[]): number {
  return lines.reduce(
    (sum, line) => sum + line.pendingQuantity * line.unitPriceKurus,
    0,
  );
}
