/* The page of a table's printed code: menu, order and waiter call. */
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { MenuView } from "@/features/public-menu/menu-view";
import { useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/client";
import { useCallWaiter, useCreateGuestOrder, useGuestTable } from "../api";
import { AddButton, CartBar, type Cart } from "./order-cart";
import { WaiterCallPanel } from "./waiter-call";

export function TablePageContent({ code }: { code: string }) {
  const t = useTranslations("Guest");
  const router = useRouter();
  const table = useGuestTable(code);
  const order = useCreateGuestOrder(code);
  const call = useCallWaiter({ tableCode: code });
  const [cart, setCart] = useState<Cart>({});

  if (table.isPending) return <PosOsLoader label={t("loading")} />;
  if (table.isError) {
    const gone = table.error instanceof ApiError && table.error.status === 404;
    return (
      <main className="mx-auto max-w-md px-4 py-10">
        <Banner variant="error" title={t(gone ? "oldCode" : "loadError")} />
      </main>
    );
  }

  const { data } = table;
  const header = (
    <div className="mx-auto flex w-full max-w-md flex-col gap-2 px-4 pt-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-base font-semibold break-words">{data.tableName}</p>
        <LocaleSwitcher compact />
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
  );
  const canOrder = data.canOrder && data.isOpen;

  return (
    <div className="min-h-dvh bg-background pb-24 text-foreground">
      {header}
      {data.menu && (
        <MenuView
          menu={data.menu}
          itemAction={
            canOrder
              ? (item) => (
                  <AddButton item={item} cart={cart} setCart={setCart} />
                )
              : undefined
          }
        />
      )}
      {canOrder && data.menu && (
        <CartBar
          cart={cart}
          setCart={setCart}
          items={data.menu.items}
          submit={async (input, idempotencyKey) => {
            const created = await order.mutateAsync({
              ...input,
              idempotencyKey,
            });
            router.push(`/o/${created.orderCode}`);
          }}
        />
      )}
    </div>
  );
}
