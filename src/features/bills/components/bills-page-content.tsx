/*
 * Bill workspace (Web PLAN 5.2). The menu and bill panels intentionally
 * keep server state in TanStack Query: totals, line snapshots and versions
 * are never reconstructed in the browser. Item mutations send the version
 * last rendered by this screen and refresh after every server response.
 */
"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Check,
  CircleAlert,
  Plus,
  ReceiptText,
  Search,
  ShoppingBag,
  Trash2,
  Utensils,
} from "lucide-react";
import { Banner } from "@/components/banner";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/client";
import type { Bill, BillItem } from "@/lib/api/types";
import { useMe } from "@/features/auth/hooks/use-me";
import { useSessionState } from "@/lib/session/use-session-state";
import { useAddBillItem } from "../hooks/use-add-bill-item";
import { useGetBill } from "../hooks/use-get-bill";
import { useListBills } from "../hooks/use-list-bills";
import { useRemoveBillItem } from "../hooks/use-remove-bill-item";
import { useListProducts } from "@/features/menu/hooks/use-list-products";
import { useListTables } from "@/features/tables/hooks/use-list-tables";

function itemNote(item: BillItem): string | null {
  const note = item.note as unknown;
  return typeof note === "string" && note.length > 0 ? note : null;
}

function isVersionConflict(error: unknown): boolean {
  return error instanceof ApiError && error.code === "VERSION_CONFLICT";
}

function numericValue(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function remainingAmount(bill: Bill): number | null {
  const remaining = numericValue(bill.remainingTotalKurus);
  if (remaining !== null) return remaining;

  // Some older API deployments may omit the derived field. These are still
  // server-returned integer amounts, so this fallback does not invent prices.
  const total = numericValue(bill.totalKurus);
  const paid = numericValue(bill.paidTotalKurus);
  return total !== null && paid !== null ? total - paid : null;
}

export function BillsPageContent() {
  const t = useTranslations("BillsPage");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const sessionState = useSessionState();
  const signedIn = sessionState.status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const businessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;
  const bills = useListBills({
    businessId,
    enabled: signedIn && Boolean(businessId),
    status: "OPEN",
    limit: 100,
  });
  const products = useListProducts({
    businessId,
    enabled: signedIn && Boolean(businessId),
    isActive: true,
    limit: 100,
  });
  const tables = useListTables({
    businessId,
    enabled: signedIn && Boolean(businessId),
    isActive: true,
    limit: 100,
  });
  const billRows = bills.data?.data ?? [];
  const requestedBillId = searchParams.get("billId");
  const selectedBillId = billRows.some((bill) => bill.id === requestedBillId)
    ? requestedBillId
    : (billRows[0]?.id ?? null);
  const selectedBill = useGetBill(selectedBillId, {
    businessId,
    enabled: signedIn && Boolean(businessId && selectedBillId),
  });
  const addItem = useAddBillItem({ businessId });
  const removeItem = useRemoveBillItem({ businessId });
  const [search, setSearch] = useState("");
  const [lineNote, setLineNote] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);

  const tableNameById = useMemo(
    () =>
      new Map((tables.data?.data ?? []).map((table) => [table.id, table.name])),
    [tables.data?.data],
  );

  const visibleProducts = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase(locale);
    return (products.data?.data ?? []).filter((product) =>
      normalized.length === 0
        ? true
        : product.name.toLocaleLowerCase(locale).includes(normalized),
    );
  }, [locale, products.data?.data, search]);

  const formatMoney = (amountKurus: number, currency: string) =>
    numericValue(amountKurus) === null
      ? t("amountUnavailable")
      : new Intl.NumberFormat(locale, { style: "currency", currency }).format(
          amountKurus / 100,
        );

  const selectBill = (billId: string) => {
    const next = new URLSearchParams(searchParams.toString());
    next.set("billId", billId);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    setActionError(null);
  };

  const handleAddItem = async (productId: string) => {
    const bill = selectedBill.data;
    if (!bill || addItem.isPending) return;
    setActionError(null);
    try {
      await addItem.mutateAsync({
        billId: bill.id,
        productId,
        quantity: 1,
        note: lineNote.trim() || undefined,
        version: bill.version,
      });
      setLineNote("");
    } catch (error) {
      if (isVersionConflict(error)) {
        await selectedBill.refetch();
        setActionError(t("versionConflict"));
      } else {
        setActionError(t("addError"));
      }
    }
  };

  const handleRemoveItem = async (itemId: string) => {
    const bill = selectedBill.data;
    if (!bill || removeItem.isPending) return;
    setActionError(null);
    try {
      await removeItem.mutateAsync({
        billId: bill.id,
        itemId,
        version: bill.version,
      });
    } catch (error) {
      if (isVersionConflict(error)) {
        await selectedBill.refetch();
        setActionError(t("versionConflict"));
      } else {
        setActionError(t("removeError"));
      }
    }
  };

  const loading =
    !signedIn ||
    me.isLoading ||
    bills.isLoading ||
    products.isLoading ||
    tables.isLoading;

  if (loading) {
    return <PosOsLoader label={t("loading")} fullScreen={false} />;
  }

  if (me.isError || bills.isError || products.isError || tables.isError) {
    return (
      <Banner variant="error" title={t("error")} description={t("errorBody")} />
    );
  }

  const bill = selectedBill.data;

  return (
    <main className="mx-auto flex w-full max-w-[1600px] min-w-0 flex-col gap-5 px-4 py-5 sm:px-6 sm:py-7">
      <header className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
            {t("eyebrow")}
          </p>
          <h1 className="mt-2 break-words text-3xl font-semibold sm:text-4xl">
            {t("title")}
          </h1>
          <p className="mt-2 max-w-prose text-base text-muted-foreground">
            {t("body")}
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-2xl border bg-card px-4 py-3 text-sm text-muted-foreground">
          <ShoppingBag aria-hidden="true" className="size-5 text-primary" />
          <span>{t("openBills", { count: billRows.length })}</span>
        </div>
      </header>

      {actionError && <Banner variant="error" title={actionError} />}

      {billRows.length === 0 ? (
        <section className="grid min-h-72 place-items-center rounded-3xl border border-dashed bg-card p-8 text-center shadow-sm">
          <div>
            <ReceiptText
              className="mx-auto size-12 text-muted-foreground"
              aria-hidden="true"
            />
            <h2 className="mt-4 text-xl font-semibold">{t("emptyTitle")}</h2>
            <p className="mt-2 max-w-prose text-base text-muted-foreground">
              {t("emptyBody")}
            </p>
          </div>
        </section>
      ) : (
        <div className="grid min-w-0 gap-4 md:grid-cols-[minmax(12rem,0.75fr)_minmax(0,1.25fr)] lg:grid-cols-[minmax(15rem,0.75fr)_minmax(16rem,0.9fr)_minmax(20rem,1.25fr)]">
          <section className="min-w-0 rounded-3xl border bg-card p-4 shadow-sm sm:p-5">
            <div className="mb-4 flex items-center gap-3">
              <Utensils aria-hidden="true" className="size-5 text-primary" />
              <div>
                <h2 className="text-lg font-semibold">{t("billListTitle")}</h2>
                <p className="text-sm text-muted-foreground">
                  {t("billListBody")}
                </p>
              </div>
            </div>
            <div className="grid gap-2">
              {billRows.map((row) => {
                const active = row.id === selectedBillId;
                return (
                  <button
                    key={row.id}
                    type="button"
                    onClick={() => selectBill(row.id)}
                    className={`min-h-16 rounded-2xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${active ? "border-primary bg-primary/10" : "bg-background hover:bg-muted"}`}
                  >
                    <span className="flex items-center justify-between gap-3">
                      <span className="truncate font-semibold">
                        {t("tableName", {
                          name:
                            tableNameById.get(row.tableId) ?? t("unknownTable"),
                        })}
                      </span>
                      {active && (
                        <Check
                          aria-hidden="true"
                          className="size-4 shrink-0 text-primary"
                        />
                      )}
                    </span>
                    <span className="mt-1 block text-sm text-muted-foreground">
                      {formatMoney(row.totalKurus, row.currency)}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="min-w-0 rounded-3xl border bg-card p-4 shadow-sm sm:p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">{t("menuTitle")}</h2>
                <p className="text-sm text-muted-foreground">{t("menuBody")}</p>
              </div>
              <Utensils aria-hidden="true" className="size-5 text-primary" />
            </div>
            <label className="relative block">
              <span className="sr-only">{t("searchLabel")}</span>
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
              />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t("searchPlaceholder")}
                className="min-h-12 w-full rounded-2xl border bg-background pl-11 pr-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            <label className="mt-3 block">
              <span className="text-sm font-medium">{t("noteLabel")}</span>
              <input
                value={lineNote}
                maxLength={120}
                onChange={(event) => setLineNote(event.target.value)}
                placeholder={t("notePlaceholder")}
                className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            <div className="mt-4 grid max-h-[32rem] gap-2 overflow-y-auto pr-1">
              {visibleProducts.map((product) => (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => void handleAddItem(product.id)}
                  disabled={!bill || addItem.isPending}
                  className="flex min-h-16 items-center justify-between gap-3 rounded-2xl border bg-background p-3 text-left transition-colors hover:bg-muted disabled:cursor-wait disabled:opacity-60"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">
                      {product.name}
                    </span>
                    <span className="mt-1 block text-sm text-muted-foreground">
                      {formatMoney(product.unitPriceKurus, product.currency)}
                    </span>
                  </span>
                  <Plus
                    aria-hidden="true"
                    className="size-5 shrink-0 text-primary"
                  />
                </button>
              ))}
              {visibleProducts.length === 0 && (
                <p className="rounded-2xl border border-dashed p-5 text-center text-base text-muted-foreground">
                  {t("noProducts")}
                </p>
              )}
            </div>
          </section>

          <section className="min-w-0 rounded-3xl border bg-card p-4 shadow-sm sm:p-5 lg:sticky lg:top-5 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto">
            {selectedBill.isLoading ? (
              <PosOsLoader label={t("billLoading")} fullScreen={false} />
            ) : selectedBill.isError || !bill ? (
              <div className="rounded-2xl border border-dashed p-5 text-base text-muted-foreground">
                {t("billUnavailable")}
              </div>
            ) : (
              <>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">
                      {t("detailEyebrow")}
                    </p>
                    <h2 className="mt-2 text-2xl font-semibold">
                      {t("tableName", {
                        name:
                          tableNameById.get(bill.tableId) ?? t("unknownTable"),
                      })}
                    </h2>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    <CircleAlert aria-hidden="true" className="size-3.5" />
                    {t("open")}
                  </span>
                </div>
                <div className="mt-5 grid gap-2">
                  {bill.items.map((item) => (
                    <article
                      key={item.id}
                      className="rounded-2xl border bg-background p-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-semibold">
                            {item.productName}
                          </p>
                          <p className="mt-1 text-sm text-muted-foreground">
                            {item.quantity} ×{" "}
                            {formatMoney(item.unitPriceKurus, bill.currency)}
                          </p>
                          {itemNote(item) && (
                            <p className="mt-2 text-sm text-muted-foreground">
                              {itemNote(item)}
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-2">
                          <span className="font-semibold">
                            {formatMoney(item.lineTotalKurus, bill.currency)}
                          </span>
                          <button
                            type="button"
                            aria-label={t("removeItem", {
                              name: item.productName,
                            })}
                            onClick={() => void handleRemoveItem(item.id)}
                            disabled={removeItem.isPending}
                            className="touch-target inline-flex items-center justify-center rounded-xl text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                          >
                            <Trash2 aria-hidden="true" className="size-4" />
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                  {bill.items.length === 0 && (
                    <div className="rounded-2xl border border-dashed p-5 text-center text-base text-muted-foreground">
                      {t("noItems")}
                    </div>
                  )}
                </div>
                <div className="mt-5 rounded-2xl bg-primary/10 p-4">
                  <div className="flex items-center justify-between gap-3 text-base text-muted-foreground">
                    <span>{t("remaining")}</span>
                    <span>
                      {formatMoney(remainingAmount(bill) ?? NaN, bill.currency)}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-3 text-xl font-semibold">
                    <span>{t("total")}</span>
                    <span>{formatMoney(bill.totalKurus, bill.currency)}</span>
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {t("serverTotal", { version: bill.version })}
                  </p>
                </div>
                <div className="sticky bottom-0 mt-4 -mx-1 rounded-2xl bg-card/95 p-1 backdrop-blur">
                  <Button type="button" size="lg" className="w-full" disabled>
                    {t("paymentNext")}
                  </Button>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
