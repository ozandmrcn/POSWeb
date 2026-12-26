/*
 * The guest's cart over a menu: quantities and notes are the only choices
 * sent; the shown total is an estimate the server's answer replaces. Shared
 * by the table page and the kiosk.
 */
"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Minus, Plus, ShoppingBag } from "lucide-react";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { PublicMenuItem } from "@/features/public-menu/types";
import { createReplayGuard } from "@/lib/api/replay-guard";
import type { GuestOrderItem } from "../api";
import { guestErrorKey } from "../errors";

export const MAX_QUANTITY = 50;
export const MAX_LINES = 30;

export type Cart = Record<string, { quantity: number; note: string }>;

export function changeQuantity(cart: Cart, id: string, by: number): Cart {
  const current = cart[id] ?? { quantity: 0, note: "" };
  const quantity = Math.min(MAX_QUANTITY, Math.max(0, current.quantity + by));
  const next = { ...cart };
  if (quantity === 0) delete next[id];
  else if (cart[id] || Object.keys(cart).length < MAX_LINES)
    next[id] = { ...current, quantity };
  return next;
}

export function cartItems(cart: Cart): GuestOrderItem[] {
  return Object.entries(cart).map(([productId, line]) => ({
    productId,
    quantity: line.quantity,
    ...(line.note.trim() && { note: line.note.trim() }),
  }));
}

export function AddButton({
  item,
  cart,
  setCart,
}: {
  item: PublicMenuItem;
  cart: Cart;
  setCart: (cart: Cart) => void;
}) {
  const t = useTranslations("Guest");
  const quantity = cart[item.id]?.quantity ?? 0;
  if (item.soldOut) return null;
  return (
    <div className="mt-2 flex items-center gap-2">
      {quantity > 0 && (
        <>
          <Button
            type="button"
            variant="outline"
            size="icon-lg"
            aria-label={t("less", { name: item.name })}
            onClick={() => setCart(changeQuantity(cart, item.id, -1))}
          >
            <Minus aria-hidden="true" />
          </Button>
          <span aria-live="polite" className="min-w-6 text-center font-bold">
            {quantity}
          </span>
        </>
      )}
      <Button
        type="button"
        size="icon-lg"
        aria-label={t("add", { name: item.name })}
        onClick={() => setCart(changeQuantity(cart, item.id, 1))}
      >
        <Plus aria-hidden="true" />
      </Button>
    </div>
  );
}

export function CartBar({
  cart,
  setCart,
  items,
  submit,
  children,
}: {
  cart: Cart;
  setCart: (cart: Cart) => void;
  items: PublicMenuItem[];
  submit: (
    order: { items: GuestOrderItem[]; note?: string },
    idempotencyKey: string,
  ) => Promise<void>;
  /** Extra choices above the send button (the kiosk's counter or takeaway). */
  children?: React.ReactNode;
}) {
  const t = useTranslations("Guest");
  const locale = useLocale();
  const [attempt] = useState(createReplayGuard);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lines = items.filter((item) => cart[item.id]);
  const count = lines.reduce(
    (sum, item) => sum + (cart[item.id]?.quantity ?? 0),
    0,
  );
  if (count === 0) return null;
  const money = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: lines[0]?.currency ?? "TRY",
  });
  // An estimate only: the server prices the order.
  const estimate = lines.reduce(
    (sum, item) => sum + item.unitPriceKurus * (cart[item.id]?.quantity ?? 0),
    0,
  );

  const send = async () => {
    const order = {
      items: cartItems(cart),
      ...(note.trim() && { note: note.trim() }),
    };
    setSending(true);
    setError(null);
    try {
      await attempt(JSON.stringify(order), undefined, (key) =>
        submit(order, key),
      );
    } catch (failure) {
      setError(t(`errors.${guestErrorKey(failure)}`));
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] text-foreground">
        <Button
          type="button"
          size="lg"
          className="mx-auto flex min-h-12 w-full max-w-md"
          onClick={() => setOpen(true)}
        >
          <ShoppingBag aria-hidden="true" />
          {t("cart", { count, total: money.format(estimate / 100) })}
        </Button>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          closeLabel={t("close")}
          className="max-h-[90dvh] grid-cols-[minmax(0,1fr)] overflow-y-auto"
        >
          <DialogHeader>
            <DialogTitle className="pr-10">{t("yourOrder")}</DialogTitle>
            <DialogDescription>{t("estimate")}</DialogDescription>
          </DialogHeader>
          <ul className="divide-y">
            {lines.map((item) => (
              <li key={item.id} className="py-2">
                <p className="font-medium break-words">
                  {cart[item.id]?.quantity}× {item.name}
                </p>
                <label className="block text-sm">
                  {t("lineNote")}
                  <input
                    value={cart[item.id]?.note ?? ""}
                    maxLength={120}
                    onChange={(event) =>
                      setCart({
                        ...cart,
                        [item.id]: {
                          quantity: cart[item.id]?.quantity ?? 1,
                          note: event.target.value,
                        },
                      })
                    }
                    className="mt-1 min-h-11 w-full rounded-xl border bg-background px-3 text-base"
                  />
                </label>
                <AddButton item={item} cart={cart} setCart={setCart} />
              </li>
            ))}
          </ul>
          <label className="block text-sm font-medium">
            {t("orderNote")}
            <input
              value={note}
              maxLength={120}
              onChange={(event) => setNote(event.target.value)}
              className="mt-1 min-h-11 w-full rounded-xl border bg-background px-3 text-base"
            />
          </label>
          {children}
          {error && <Banner variant="error" title={error} />}
          <Button
            type="button"
            size="lg"
            className="min-h-12"
            disabled={sending}
            onClick={() => void send()}
          >
            {sending
              ? t("sending")
              : t("send", { total: money.format(estimate / 100) })}
          </Button>
        </DialogContent>
      </Dialog>
    </>
  );
}
