/*
 * Live order tracking (Web PLAN 22.2). Lists every open bill, longest waiting
 * first, filtered by order phase, and advances a bill to the next phase when
 * the user holds ORDERS_UPDATE. A card names its tables (a bill only carries
 * ids) and shows what was ordered. Read-only subscriptions show a banner and
 * disable the action; the backend still checks every request, and a refusal is
 * explained while the hook reloads the list. Detail links use
 * getOrderDetailPath so this screen and future notifications share one route.
 */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { LiveDuration } from "@/components/live-duration";
import { useMe } from "@/features/auth/hooks/use-me";
import { mayUser } from "@/features/permissions/may-user";
import { billTableIds, joinTableNames } from "@/features/bills/bill-display";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import { useSessionState } from "@/lib/session/use-session-state";
import { useUpdateBillOrderPhase } from "@/features/bills/hooks/use-update-bill-order-phase";
import { saleName, saleTypeOf } from "@/features/tables/order-target";
import { useListTables } from "@/features/tables/hooks/use-list-tables";
import { Link } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/client";
import type { Bill } from "@/lib/api/types";
import { getOrderDetailPath } from "../get-order-detail-path";
import { isTableNumber } from "../table-title";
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

/*
 * One colour per phase, so the state is read before the word: new waits for
 * the kitchen, preparing is in progress, ready is to be carried out.
 */
const PHASE_TONE: Record<OrderPhase, string> = {
  OPEN_ORDER:
    "border-status-occupied/40 bg-status-occupied/10 text-status-occupied",
  PREPARING: "border-status-paid/40 bg-status-paid/10 text-status-paid",
  READY: "border-status-free/40 bg-status-free/10 text-status-free",
  SERVED:
    "border-status-readonly/40 bg-status-readonly/10 text-status-readonly",
};

const NEXT_KEY = {
  PREPARING: "advanceToPreparing",
  READY: "advanceToReady",
  SERVED: "advanceToServed",
} as const;

/** Why the server refused to advance an order (`OrdersPage` keys). */
function advanceErrorKey(error: unknown) {
  if (!(error instanceof ApiError)) return "advanceError" as const;
  if (error.code === "VERSION_CONFLICT") return "versionConflict" as const;
  if (error.code === "BILL_NOT_OPEN") return "billNotOpen" as const;
  return error.status === 403
    ? ("advanceDenied" as const)
    : ("advanceError" as const);
}

/** "2× Tea, 1× Cake": the same product on several lines counts once. */
function itemSummary(items: Bill["items"]) {
  const quantities = new Map<string, number>();
  for (const item of items)
    quantities.set(
      item.productName,
      (quantities.get(item.productName) ?? 0) + item.quantity,
    );
  return {
    count: [...quantities.values()].reduce((sum, value) => sum + value, 0),
    text: [...quantities]
      .map(([name, quantity]) => `${quantity}× ${name}`)
      .join(", "),
  };
}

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
  const [error, setError] = useState<string | null>(null);
  // A notification links here as `?order={billId}`.
  const focusedId = useSearchParams()?.get("order") ?? null;

  const orders = useOpenOrders({ businessId, enabled: signedIn && canRead });
  const tables = useListTables({
    businessId,
    enabled: signedIn && canRead && mayUser(me.data, "TABLES_READ"),
    limit: "all",
  });
  const advance = useUpdateBillOrderPhase({ businessId });

  const tableNames = useMemo(
    () =>
      new Map((tables.data?.data ?? []).map((table) => [table.id, table.name])),
    [tables.data],
  );
  const all = useMemo(
    () =>
      [...(orders.data?.data ?? [])].sort(
        (a, b) => Date.parse(a.openedAt) - Date.parse(b.openedAt),
      ),
    [orders.data],
  );
  const grouped = useMemo(() => ordersByPhase(all), [all]);
  const visible = phase === "ALL" ? all : grouped[phase];

  const handleAdvance = async (bill: Bill, target: OrderPhase) => {
    setError(null);
    try {
      await advance.mutateAsync({
        billId: bill.id,
        orderPhase: target,
        version: bill.version,
      });
    } catch (failure) {
      setError(t(advanceErrorKey(failure)));
    }
  };

  if (!signedIn || me.isLoading) {
    return <PosOsLoader label={t("loading")} />;
  }
  if (me.isError) {
    return <Banner variant="error" title={t("loadError")} />;
  }
  if (!canRead) {
    return (
      <Banner
        variant="warning"
        title={t("deniedTitle")}
        description={t("deniedBody")}
      />
    );
  }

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
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((bill) => (
          <OrderCard
            key={bill.id}
            bill={bill}
            focused={bill.id === focusedId}
            tableName={joinTableNames(billTableIds(bill), tableNames)}
            asOf={orders.dataUpdatedAt}
            canAdvance={canAdvance && !readOnly}
            advancing={advance.isPending}
            locale={locale}
            onAdvance={(target) => void handleAdvance(bill, target)}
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

      {readOnly && (
        <Banner
          variant="warning"
          title={t("readOnlyTitle")}
          description={t("readOnlyBody")}
        />
      )}

      {error && <Banner variant="error" title={error} />}

      {focusedId &&
        orders.data &&
        !orders.isFetching &&
        !all.some((bill) => bill.id === focusedId) && (
          <Banner variant="warning" title={t("orderGone")} />
        )}

      <div
        role="group"
        aria-label={t("filterLabel")}
        className="flex flex-wrap gap-2"
      >
        {(["ALL", ...ORDER_PHASES] as const).map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={phase === value}
            onClick={() => setPhase(value)}
            className={cn(
              "min-h-11 rounded-2xl border px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              phase === value
                ? "bg-primary text-primary-foreground"
                : "bg-card text-foreground",
            )}
          >
            {value === "ALL" ? t("filterAll") : t(phaseLabelKey(value))} (
            {value === "ALL" ? all.length : grouped[value].length})
          </button>
        ))}
      </div>

      {content}
    </main>
  );
}

function OrderCard({
  bill,
  focused,
  tableName,
  asOf,
  canAdvance,
  advancing,
  locale,
  onAdvance,
}: {
  bill: Bill;
  /** The order a notification pointed at. */
  focused: boolean;
  /** Null for a sale without a table, or while the names are unknown. */
  tableName: string | null;
  /** When the bill's `openDurationSeconds` was received (epoch ms). */
  asOf: number;
  canAdvance: boolean;
  advancing: boolean;
  locale: string;
  onAdvance: (target: OrderPhase) => void;
}) {
  const t = useTranslations("OrdersPage");
  const card = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (focused) card.current?.scrollIntoView?.({ block: "center" });
  }, [focused]);
  const hasTable = billTableIds(bill).length > 0;
  const title = hasTable
    ? tableName && isTableNumber(tableName)
      ? t("numberedTable", { name: tableName })
      : (tableName ?? t("table"))
    : saleName(
        bill,
        t(saleTypeOf(bill) === "TAKEAWAY" ? "takeaway" : "counter"),
      );
  const next = NEXT_PHASE[bill.orderPhase];
  const items = itemSummary(bill.items);

  return (
    <li
      ref={card}
      aria-current={focused || undefined}
      className={cn(
        "flex min-w-0 flex-col gap-3 rounded-3xl border bg-card p-4 shadow-sm",
        focused && "border-primary ring-2 ring-primary",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold break-words">{title}</h2>
          {typeof bill.openDurationSeconds === "number" && (
            <p className="text-sm text-muted-foreground">
              {t("openFor")}{" "}
              <LiveDuration seconds={bill.openDurationSeconds} asOf={asOf} />
            </p>
          )}
        </div>
        <span
          data-phase={bill.orderPhase}
          className={cn(
            "shrink-0 rounded-full border px-3 py-1 text-sm font-semibold",
            PHASE_TONE[bill.orderPhase],
          )}
        >
          {t(phaseLabelKey(bill.orderPhase))}
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-sm text-muted-foreground">
          {t("itemsSummary", { count: items.count })}
        </p>
        <p className="line-clamp-3 text-base break-words">{items.text}</p>
      </div>
      <p className="text-lg font-semibold tabular-nums" data-order-total>
        {formatMoney(bill.totalKurus, bill.currency, locale)}
      </p>

      <div className="flex flex-wrap gap-2">
        <Link
          href={getOrderDetailPath(bill)}
          className="inline-flex min-h-12 items-center justify-center rounded-2xl border bg-background px-4 text-base font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {t("orderDetail")}
        </Link>
        {next && next !== "OPEN_ORDER" && (
          <Button
            type="button"
            size="lg"
            className="h-auto min-h-12 flex-1 whitespace-normal"
            disabled={!canAdvance || advancing}
            onClick={() => onAdvance(next)}
          >
            {t(NEXT_KEY[next])}
          </Button>
        )}
      </div>
    </li>
  );
}
