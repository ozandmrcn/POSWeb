/*
 * Live order tracking (Web PLAN 22.2). Lists every open bill, groups it by
 * order phase, and advances a bill to the next phase when the user holds
 * ORDERS_UPDATE. Read-only subscriptions show a banner and disable the action;
 * the backend still enforces the permission on every request. Detail links use
 * getOrderDetailPath so the /orders screen and future notifications share one
 * route.
 */
"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { useMe } from "@/features/auth/hooks/use-me";
import { mayUser } from "@/features/permissions/may-user";
import { billTableIds } from "@/features/bills/bill-display";
import { formatMoney } from "@/lib/money";
import { formatDuration } from "@/lib/duration";
import { useSessionState } from "@/lib/session/use-session-state";
import { useUpdateBillOrderPhase } from "@/features/bills/hooks/use-update-bill-order-phase";
import type { Bill } from "@/lib/api/types";
import { getOrderDetailPath } from "../get-order-detail-path";
import {
  ORDER_PHASES,
  ordersByPhase,
  phaseLabelKey,
  useOpenOrders,
  type OrderPhase,
} from "../use-orders";

const NEXT_PHASE: Record<OrderPhase, OrderPhase | null> = {
  OPEN_ORDER: "PREPARING",
  PREPARING: "READY",
  READY: "SERVED",
  SERVED: null,
};

const NEXT_KEY: Record<OrderPhase, string> = {
  OPEN_ORDER: "advanceToPreparing",
  PREPARING: "advanceToReady",
  READY: "advanceToServed",
  SERVED: "served",
};

export function OrdersPageContent() {
  const t = useTranslations("OrdersPage");
  const locale = useLocale();
  const sessionState = useSessionState();
  const signedIn = sessionState.status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const businessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;
  const canRead = mayUser(me.data, "ORDERS_READ");
  const canAdvance = mayUser(me.data, "ORDERS_UPDATE");
  const readOnly = me.data?.businessStatus !== "ACTIVE";
  const [phase, setPhase] = useState<OrderPhase | "ALL">("ALL");

  const orders = useOpenOrders({ businessId, enabled: signedIn && canRead });
  const advance = useUpdateBillOrderPhase({ businessId });

  const grouped = useMemo(
    () => ordersByPhase(orders.data?.data ?? []),
    [orders.data],
  );
  const counts = useMemo(() => {
    const all = orders.data?.data ?? [];
    return {
      ALL: all.length,
      ...ORDER_PHASES.reduce<Record<OrderPhase, number>>(
        (acc, value) => {
          acc[value] = grouped[value].length;
          return acc;
        },
        {} as Record<OrderPhase, number>,
      ),
    };
  }, [orders.data, grouped]);

  const visible = phase === "ALL" ? (orders.data?.data ?? []) : grouped[phase];

  const handleAdvance = (
    billId: string,
    target: OrderPhase,
    version: number,
  ) => {
    void advance
      .mutateAsync({ billId, orderPhase: target, version })
      .catch(() => {
        // The hook invalidates lists and seeds the detail on success; a failure
        // leaves the server state untouched and the list refetches on next load.
      });
  };

  let content;
  if (orders.isLoading) {
    content = <PosOsLoader label={t("loading")} />;
  } else if (orders.isError) {
    content = (
      <Banner variant="error" title={t("loadError")}>
        <Button
          type="button"
          variant="outline"
          onClick={() => void orders.refetch()}
        >
          {t("retry")}
        </Button>
      </Banner>
    );
  } else if (visible.length === 0) {
    content = (
      <p className="rounded-3xl border border-dashed p-8 text-center text-base text-muted-foreground">
        {phase === "ALL"
          ? t("emptyAll")
          : t("emptyPhase", { phase: t(phaseLabelKey(phase)) })}
      </p>
    );
  } else {
    content = (
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((bill) => (
          <OrderCard
            key={bill.id}
            bill={bill}
            canAdvance={canAdvance && !readOnly}
            advancing={advance.isPending}
            locale={locale}
            onAdvance={handleAdvance}
          />
        ))}
      </ul>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-7xl min-w-0 flex-col gap-4 px-4 py-6 sm:px-6 sm:py-8">
      <header className="flex min-w-0 flex-col gap-2">
        <h1 className="break-words text-3xl font-semibold sm:text-4xl">
          {t("title")}
        </h1>
        <p className="max-w-prose text-base text-muted-foreground">
          {t("body")}
        </p>
      </header>

      {!canRead && (
        <Banner
          variant="warning"
          title={t("deniedTitle")}
          description={t("deniedBody")}
        />
      )}
      {readOnly && (
        <Banner
          variant="warning"
          title={t("readOnlyTitle")}
          description={t("readOnlyBody")}
        />
      )}

      <div
        role="tablist"
        aria-label={t("filterLabel")}
        className="flex gap-2 overflow-x-auto pb-1"
      >
        <PhaseChip
          active={phase === "ALL"}
          count={counts.ALL}
          onClick={() => setPhase("ALL")}
          label={t("filterAll")}
        />
        {ORDER_PHASES.map((value) => (
          <PhaseChip
            key={value}
            active={phase === value}
            count={counts[value]}
            onClick={() => setPhase(value)}
            label={t(phaseLabelKey(value))}
          />
        ))}
      </div>

      {content}
    </main>
  );
}

function PhaseChip({
  active,
  count,
  onClick,
  label,
}: {
  active: boolean;
  count: number;
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`touch-target shrink-0 rounded-2xl border px-4 text-sm font-medium ${
        active
          ? "bg-primary text-primary-foreground"
          : "bg-card text-foreground"
      }`}
    >
      {label} ({count})
    </button>
  );
}

function OrderCard({
  bill,
  canAdvance,
  advancing,
  locale,
  onAdvance,
}: {
  bill: Bill;
  canAdvance: boolean;
  advancing: boolean;
  locale: string;
  onAdvance: (billId: string, target: OrderPhase, version: number) => void;
}) {
  const t = useTranslations("OrdersPage");
  const duration = formatDuration(bill.openDurationSeconds, (key, values) =>
    t(key, values),
  );
  const tableId = billTableIds(bill)[0];
  const title = tableId
    ? `#${tableId.slice(0, 8)}`
    : t(bill.billType === "TAKEAWAY" ? "takeaway" : "counter");
  const href = getOrderDetailPath(bill);
  const next = NEXT_PHASE[bill.orderPhase];

  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-3xl border bg-card p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-lg font-semibold break-words">{title}</p>
          {duration && (
            <p className="text-sm text-muted-foreground">
              {t("duration", { duration })}
            </p>
          )}
        </div>
        <span className="shrink-0 rounded-full bg-primary/15 px-3 py-1 text-xs font-semibold text-primary">
          {t(phaseLabelKey(bill.orderPhase))}
        </span>
      </div>

      <p className="text-sm text-muted-foreground">
        {t("itemsSummary", { count: bill.items.length })}
      </p>
      <p className="text-base font-semibold" data-order-total>
        {formatMoney(bill.remainingTotalKurus, bill.currency, locale)}
      </p>

      <div className="flex flex-wrap gap-2">
        <Link
          href={href}
          className="touch-target inline-flex items-center justify-center rounded-2xl border border-border bg-background px-4 text-base font-medium min-h-12"
        >
          {t("orderDetail")}
        </Link>
        {next && (
          <Button
            type="button"
            size="lg"
            disabled={!canAdvance || advancing}
            onClick={() => onAdvance(bill.id, next, bill.version)}
          >
            {t(NEXT_KEY[bill.orderPhase])}
          </Button>
        )}
      </div>
    </li>
  );
}
