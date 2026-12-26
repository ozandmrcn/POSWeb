/*
 * The self-service kiosk: full screen ordering on a paired tablet. It starts
 * over when nobody touches it, and is left only with the PIN.
 */
"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { QrCode } from "@/components/qr-code";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AddButton,
  CartBar,
  type Cart,
} from "@/features/guest/components/order-cart";
import { WaiterCallPanel } from "@/features/guest/components/waiter-call";
import type { GuestOrder } from "@/features/guest/api";
import { MenuView } from "@/features/public-menu/menu-view";
import { useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/client";
import { kioskRoute, useKiosk } from "../api";

/** Nobody touching it this long starts the kiosk over. */
export const IDLE_MS = 90_000;
const FIELD =
  "mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base";

export function KioskPageContent() {
  const t = useTranslations("Kiosk");
  const queryClient = useQueryClient();
  const { menu, order, call } = useKiosk();
  const [cart, setCart] = useState<Cart>({});
  const [billType, setBillType] = useState<"COUNTER" | "TAKEAWAY">("COUNTER");
  const [placed, setPlaced] = useState<GuestOrder | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [round, setRound] = useState(0);

  const startOver = useCallback(() => {
    setCart({});
    setPlaced(null);
    setLeaving(false);
    setBillType("COUNTER");
    // A new key remounts the cart and call panels, dropping their state.
    setRound((value) => value + 1);
  }, []);

  useEffect(() => {
    let timer = window.setTimeout(startOver, IDLE_MS);
    const touch = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(startOver, IDLE_MS);
    };
    const events = ["pointerdown", "keydown", "scroll"] as const;
    for (const name of events) window.addEventListener(name, touch, true);
    return () => {
      window.clearTimeout(timer);
      for (const name of events) window.removeEventListener(name, touch, true);
    };
  }, [startOver]);

  if (menu.isPending) return <PosOsLoader label={t("loading")} />;
  if (menu.isError) {
    const unpaired =
      menu.error instanceof ApiError &&
      (menu.error.status === 404 || menu.error.status === 401);
    return unpaired ? (
      <PairForm
        onPaired={() => void queryClient.resetQueries({ queryKey: ["kiosk"] })}
      />
    ) : (
      <main className="mx-auto max-w-md px-4 py-10">
        <Banner variant="error" title={t("loadError")} />
        <Button
          type="button"
          size="lg"
          className="mt-3 min-h-12 w-full"
          onClick={() => void menu.refetch()}
        >
          {t("retry")}
        </Button>
      </main>
    );
  }

  const data = menu.data;

  if (placed) {
    return (
      <main className="grid min-h-dvh place-items-center bg-background px-4 py-8 text-center text-foreground">
        <section className="w-full max-w-md">
          <h1 className="text-2xl font-semibold">{t("done")}</h1>
          <p className="mt-4 text-7xl font-bold tabular-nums">
            {placed.orderNumber}
          </p>
          <p className="mt-2 text-base">{t("payAtCounter")}</p>
          <QrCode
            value={`${window.location.origin}/o/${placed.orderCode}`}
            label={t("qr")}
          />
          <Button
            type="button"
            size="lg"
            className="mt-6 min-h-12 w-full"
            onClick={startOver}
          >
            {t("newOrder")}
          </Button>
        </section>
      </main>
    );
  }

  return (
    <div key={round} className="min-h-dvh bg-background pb-24 text-foreground">
      <div className="mx-auto flex w-full max-w-md flex-col gap-2 px-4 pt-4">
        <div className="flex items-center justify-between gap-2">
          <LocaleSwitcher compact />
          <Button
            type="button"
            variant="ghost"
            className="min-h-11"
            onClick={() => setLeaving(true)}
          >
            {t("leave")}
          </Button>
        </div>
        {!data.isOpen && <Banner variant="warning" title={t("closed")} />}
        {data.canCallWaiter && data.isOpen && (
          <WaiterCallPanel
            send={(input, _table, idempotencyKey) =>
              call.mutateAsync({ input, idempotencyKey })
            }
          />
        )}
      </div>
      {data.menu ? (
        <MenuView
          menu={data.menu}
          itemAction={
            data.isOpen
              ? (item) => (
                  <AddButton item={item} cart={cart} setCart={setCart} />
                )
              : undefined
          }
        />
      ) : (
        <p className="p-6 text-center">{t("noMenu")}</p>
      )}
      {data.menu && data.isOpen && (
        <CartBar
          cart={cart}
          setCart={setCart}
          items={data.menu.items}
          submit={async (input, idempotencyKey) => {
            setPlaced(
              await order.mutateAsync({
                ...input,
                billType,
                idempotencyKey,
              }),
            );
          }}
        >
          <div className="grid grid-cols-2 gap-2">
            {(["COUNTER", "TAKEAWAY"] as const).map((type) => (
              <Button
                key={type}
                type="button"
                variant={billType === type ? "default" : "outline"}
                aria-pressed={billType === type}
                className="min-h-12"
                onClick={() => setBillType(type)}
              >
                {t(type === "COUNTER" ? "eatHere" : "takeAway")}
              </Button>
            ))}
          </div>
        </CartBar>
      )}
      {leaving && <LeaveDialog onClose={() => setLeaving(false)} />}
    </div>
  );
}

function PairForm({ onPaired }: { onPaired: () => void }) {
  const t = useTranslations("Kiosk");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  return (
    <main className="mx-auto w-full max-w-md px-4 py-10">
      <h1 className="text-2xl font-semibold">{t("pairTitle")}</h1>
      <p className="mt-2 text-base text-muted-foreground">{t("pairBody")}</p>
      <form
        className="mt-4 grid gap-3"
        autoComplete="off"
        onSubmit={(event) => {
          event.preventDefault();
          const values = new FormData(event.currentTarget);
          setBusy(true);
          setError(false);
          kioskRoute("pair", {
            kioskId: String(values.get("kioskId")).trim(),
            kioskSecret: String(values.get("kioskSecret")).trim(),
            pin: String(values.get("pin")),
          })
            .then(onPaired)
            .catch(() => setError(true))
            .finally(() => setBusy(false));
        }}
      >
        <label className="block text-sm font-medium">
          {t("kioskId")}
          <input name="kioskId" required className={FIELD} />
        </label>
        <label className="block text-sm font-medium">
          {t("kioskSecret")}
          <input
            name="kioskSecret"
            type="password"
            required
            className={FIELD}
          />
        </label>
        <label className="block text-sm font-medium">
          {t("pin")}
          <input
            name="pin"
            type="password"
            inputMode="numeric"
            pattern="\d{4,8}"
            required
            className={FIELD}
          />
        </label>
        {error && <Banner variant="error" title={t("pairError")} />}
        <Button type="submit" size="lg" className="min-h-12" disabled={busy}>
          {t("pair")}
        </Button>
      </form>
    </main>
  );
}

function LeaveDialog({ onClose }: { onClose: () => void }) {
  const t = useTranslations("Kiosk");
  const [pin, setPin] = useState("");
  const [wrong, setWrong] = useState(false);
  const router = useRouter();

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent closeLabel={t("cancel")}>
        <DialogHeader>
          <DialogTitle className="pr-10">{t("leave")}</DialogTitle>
        </DialogHeader>
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            setWrong(false);
            kioskRoute("unpair", { pin })
              .then(() => router.push("/"))
              .catch(() => setWrong(true));
          }}
        >
          <label className="block text-sm font-medium">
            {t("pin")}
            <input
              type="password"
              inputMode="numeric"
              value={pin}
              onChange={(event) => setPin(event.target.value)}
              className={FIELD}
            />
          </label>
          {wrong && <Banner variant="error" title={t("wrongPin")} />}
          <Button type="submit" size="lg" className="min-h-12">
            {t("leave")}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
