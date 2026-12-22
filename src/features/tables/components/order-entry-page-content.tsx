/*
 * Dedicated order entry view for a table (Web PLAN 16.9). Separate from the
 * bill payment workspace: it opens a table's open bill (or lets an owner /
 * cashier open one) and exposes the product catalog so lines can be added.
 * Payments, closing and receipts happen in the bill workspace reached through
 * the explicit "Continue to payment" action. Totals, versions and line
 * snapshots come from the server; nothing is recomputed here.
 */
"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import {
  Plus,
  ReceiptText,
  ShoppingBag,
  Trash2,
  MoreVertical,
} from "lucide-react";
import { Banner } from "@/components/banner";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { Button } from "@/components/ui/button";
import { ProductImage } from "@/components/product-image";
import { formatMoney } from "@/lib/money";
import type { BillItem } from "@/lib/api/types";
import { ApiError } from "@/lib/api/client";
import { useMe } from "@/features/auth/hooks/use-me";
import { useSessionState } from "@/lib/session/use-session-state";
import { useGetTable } from "@/features/tables/hooks/use-get-table";
import { useOpenBill } from "@/features/bills/hooks/use-open-bill";
import { useGetBill } from "@/features/bills/hooks/use-get-bill";
import { useListBills } from "@/features/bills/hooks/use-list-bills";
import { useAddBillItem } from "@/features/bills/hooks/use-add-bill-item";
import { useRemoveBillItem } from "@/features/bills/hooks/use-remove-bill-item";
import { useListProducts } from "@/features/menu/hooks/use-list-products";
import { TableBillActionsMenu } from "./table-bill-actions-menu";

function isAccessReadOnlyError(error: unknown): boolean {
  return error instanceof ApiError && error.code === "ACCESS_READ_ONLY";
}

function isVersionConflict(error: unknown): boolean {
  return error instanceof ApiError && error.code === "VERSION_CONFLICT";
}

function groupBillItems(
  items: BillItem[],
  imageByProductId: Map<string, string | null>,
) {
  const groups = new Map<
    string,
    {
      productId: string | null;
      productName: string;
      unitPriceKurus: number;
      quantity: number;
      lineTotalKurus: number;
      note: string | null;
      imageUrl: string | null;
      itemIds: string[];
    }
  >();
  for (const item of items) {
    const productId = item.productId as unknown as string | null;
    const key = `${productId ?? item.productName}|${item.unitPriceKurus}`;
    const existing = groups.get(key);
    if (existing) {
      existing.quantity += item.quantity;
      existing.lineTotalKurus += item.lineTotalKurus;
      existing.itemIds.push(item.id);
      continue;
    }
    groups.set(key, {
      productId,
      productName: item.productName,
      unitPriceKurus: item.unitPriceKurus,
      quantity: item.quantity,
      lineTotalKurus: item.lineTotalKurus,
      note: (() => {
        const note = item.note as string | null | undefined;
        return typeof note === "string" && note.length > 0 ? note : null;
      })(),
      imageUrl: productId ? (imageByProductId.get(productId) ?? null) : null,
      itemIds: [item.id],
    });
  }
  return [...groups.values()];
}

interface OrderEntryPageContentProps {
  tableId: string;
}

export function OrderEntryPageContent({ tableId }: OrderEntryPageContentProps) {
  const t = useTranslations("OrderEntryPage");
  const locale = useLocale();
  const router = useRouter();
  const sessionState = useSessionState();
  const signedIn = sessionState.status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const businessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;
  const canWrite =
    (me.data?.userRole === "OWNER" || me.data?.userRole === "CASHIER") &&
    me.data?.businessStatus === "ACTIVE";

  const table = useGetTable(tableId, {
    businessId,
    enabled: signedIn && Boolean(businessId),
  });
  const openBills = useListBills({
    businessId,
    enabled: signedIn && Boolean(businessId),
    status: "OPEN",
    limit: 100,
  });
  const billForTable =
    openBills.data?.data.find(
      (bill) => (bill.tableId as string | null) === tableId,
    ) ?? null;
  const openBill = useOpenBill({ businessId });
  const billId = billForTable?.id;
  const bill = useGetBill(billId, {
    businessId,
    enabled: signedIn && Boolean(businessId && billId),
  });
  const products = useListProducts({
    businessId,
    enabled: signedIn && Boolean(businessId),
    isActive: true,
    limit: 100,
  });
  const addItem = useAddBillItem({ businessId });
  const removeItem = useRemoveBillItem({ businessId });

  const [lineNote, setLineNote] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const productImageById = useMemo(
    () =>
      new Map(
        (products.data?.data ?? []).map((product) => [
          product.id,
          typeof product.imageUrl === "string" ? product.imageUrl : null,
        ]),
      ),
    [products.data?.data],
  );

  const freeTables = useMemo(() => {
    const occupiedTableIds = new Set<string>(
      (openBills.data?.data ?? [])
        .map((b) => b.tableId as string | null)
        .filter((id): id is string => typeof id === "string" && id !== null),
    );
    return (table.data ? [table.data] : []).filter(
      (t) => t.isActive && !occupiedTableIds.has(t.id),
    );
  }, [openBills.data?.data, table.data]);

  const mergeTargets = useMemo(
    () =>
      (openBills.data?.data ?? []).filter(
        (b) => b.id !== billId && b.status === "OPEN",
      ),
    [openBills.data?.data, billId],
  );

  const loading =
    !signedIn ||
    me.isLoading ||
    table.isLoading ||
    openBills.isLoading ||
    (billId ? bill.isLoading : false) ||
    products.isLoading;

  if (loading) {
    return <PosOsLoader label={t("loading")} fullScreen={false} />;
  }

  if (me.isError || table.isError || openBills.isError || products.isError) {
    return (
      <Banner variant="error" title={t("error")} description={t("errorBody")} />
    );
  }

  const currentTable = table.data;
  const currentBill = bill.data;
  const hasOpenBill = Boolean(currentBill);
  const canOpenOrder = canWrite && !hasOpenBill;

  const handleOpenOrder = async () => {
    if (!currentTable || openBill.isPending) return;
    setActionError(null);
    try {
      await openBill.mutateAsync({
        tableId: currentTable.id,
        billType: "DINE_IN",
      });
    } catch (err) {
      if (isAccessReadOnlyError(err)) {
        setActionError(t("writeDenied"));
      } else {
        setActionError(t("openBillError"));
      }
    }
  };

  const handleAddItem = async (productId: string) => {
    const current = currentBill;
    if (!current || addItem.isPending) return;
    setActionError(null);
    try {
      await addItem.mutateAsync({
        billId: current.id,
        productId,
        quantity: 1,
        note: lineNote.trim() || undefined,
        version: current.version,
      });
      setLineNote("");
    } catch (err) {
      if (isVersionConflict(err)) {
        void bill.refetch();
        setActionError(t("versionConflict"));
      } else if (isAccessReadOnlyError(err)) {
        setActionError(t("writeDenied"));
      } else {
        setActionError(t("addError"));
      }
    }
  };

  const handleRemoveItem = async (itemId: string) => {
    const current = currentBill;
    if (!current || removeItem.isPending) return;
    setActionError(null);
    try {
      await removeItem.mutateAsync({
        billId: current.id,
        itemId,
        version: current.version,
      });
    } catch (err) {
      if (isVersionConflict(err)) {
        void bill.refetch();
        setActionError(t("versionConflict"));
      } else if (isAccessReadOnlyError(err)) {
        setActionError(t("writeDenied"));
      } else {
        setActionError(t("removeError"));
      }
    }
  };

  const groupedItems = groupBillItems(
    currentBill?.items ?? [],
    productImageById,
  );

  const currency = currentBill?.currency ?? "TRY";
  const formatMoneyBill = (amountKurus: number) =>
    formatMoney(amountKurus, currency, locale);

  const continueToPayment = () => {
    if (currentBill) router.push(`/bills?billId=${currentBill.id}`);
  };

  const handleActionComplete = () => {
    setMenuOpen(false);
  };

  return (
    <main className="mx-auto flex w-full max-w-7xl min-w-0 flex-col gap-5 px-4 py-5 sm:px-6 sm:py-7">
      <header className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
            {t("eyebrow")}
          </p>
          <h1 className="mt-2 break-words text-3xl font-semibold sm:text-4xl">
            {currentTable?.name ?? t("orderEntry")}
          </h1>
          <p className="mt-2 max-w-prose text-base text-muted-foreground">
            {t("body")}
          </p>
        </div>
        <div className="flex items-end gap-2">
          {canOpenOrder && (
            <Button
              type="button"
              size="lg"
              disabled={openBill.isPending}
              onClick={handleOpenOrder}
            >
              <ShoppingBag aria-hidden="true" />
              {openBill.isPending ? t("openingOrder") : t("openOrder")}
            </Button>
          )}
          {hasOpenBill && (
            <>
              <Button type="button" size="lg" onClick={continueToPayment}>
                <ReceiptText aria-hidden="true" />
                {t("continueToPayment")}
              </Button>
              {canWrite && (
                <Button
                  type="button"
                  size="lg"
                  variant="outline"
                  aria-label={t("tableActions")}
                  onClick={() => setMenuOpen(true)}
                >
                  <MoreVertical aria-hidden="true" className="size-4" />
                </Button>
              )}
            </>
          )}
        </div>
      </header>

      {actionError && <Banner variant="error" title={actionError} />}

      {!hasOpenBill && canOpenOrder && (
        <section className="grid min-h-72 place-items-center rounded-3xl border border-dashed bg-card p-8 text-center shadow-sm">
          <div>
            <ShoppingBag
              className="mx-auto size-12 text-muted-foreground"
              aria-hidden="true"
            />
            <h2 className="mt-4 text-xl font-semibold">
              {t("noOpenBillTitle")}
            </h2>
            <p className="mt-2 max-w-prose text-base text-muted-foreground">
              {t("noOpenBillBody")}
            </p>
          </div>
        </section>
      )}

      {hasOpenBill && (
        <div className="grid min-w-0 gap-4 md:grid-cols-[minmax(14rem,0.7fr)_minmax(0,1.3fr)]">
          <section className="min-w-0 rounded-3xl border bg-card p-4 shadow-sm sm:p-5">
            <div className="mb-4 flex items-center gap-3">
              <ShoppingBag aria-hidden="true" className="size-5 text-primary" />
              <div>
                <h2 className="text-lg font-semibold">{t("menuTitle")}</h2>
                <p className="text-sm text-muted-foreground">{t("menuBody")}</p>
              </div>
            </div>
            <div className="relative mt-2">
              <input
                value={lineNote}
                onChange={(event) => setLineNote(event.target.value)}
                maxLength={120}
                placeholder={t("notePlaceholder")}
                className="min-h-12 w-full rounded-2xl border bg-background pl-10 pr-4 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
              <Plus
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-muted-foreground"
              />
            </div>
            <div className="mt-4 grid max-h-[34rem] gap-2 overflow-y-auto pr-1">
              {(products.data?.data ?? []).map((product) => (
                <button
                  key={product.id}
                  type="button"
                  disabled={!currentBill || addItem.isPending || !canWrite}
                  onClick={() => void handleAddItem(product.id)}
                  className="flex min-h-16 items-center justify-between gap-3 rounded-2xl border bg-background p-3 text-left transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <ProductImage
                      src={
                        typeof product.imageUrl === "string"
                          ? product.imageUrl
                          : null
                      }
                      alt={product.name}
                      sizes="56px"
                      className="w-14 shrink-0"
                    />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">
                        {product.name}
                      </span>
                      <span className="mt-1 block text-sm text-muted-foreground">
                        {formatMoneyBill(product.unitPriceKurus)}
                      </span>
                    </span>
                  </span>
                  <Plus
                    aria-hidden="true"
                    className="size-5 shrink-0 text-primary"
                  />
                </button>
              ))}
              {(products.data?.data ?? []).length === 0 && (
                <p className="rounded-2xl border border-dashed p-5 text-center text-base text-muted-foreground">
                  {t("noProducts")}
                </p>
              )}
            </div>
          </section>

          <section className="min-w-0 rounded-3xl border bg-card p-4 shadow-sm sm:p-5 lg:sticky lg:top-5 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">
                  {t("currentOrderEyebrow")}
                </p>
                <h2 className="mt-2 text-2xl font-semibold">
                  {currentBill?.tableId
                    ? t("tableName", {
                        name:
                          currentTable?.name ??
                          (typeof currentBill.tableId === "string"
                            ? currentBill.tableId
                            : String(currentBill.tableId ?? "")),
                      })
                    : t("orderEntry")}
                </h2>
              </div>
            </div>
            <div className="mt-4 grid gap-2">
              {groupedItems.map((group) => (
                <article
                  key={group.productId ?? group.productName}
                  className="rounded-2xl border bg-background p-2.5 sm:p-3"
                >
                  <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center justify-between">
                    <div className="min-w-0 flex-1">
                      <ProductImage
                        src={group.imageUrl}
                        alt={group.productName}
                        sizes="48px"
                        className="size-10 shrink-0 rounded-xl"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">
                          {group.productName}
                        </p>
                        {group.note && (
                          <p className="mt-1 text-sm text-muted-foreground">
                            {group.note}
                          </p>
                        )}
                        <div className="mt-1 flex min-w-0 flex-wrap items-center gap-2 text-sm text-muted-foreground tabular-nums">
                          <span>{group.quantity}</span>
                          <span>×</span>
                          <span>{formatMoneyBill(group.unitPriceKurus)}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="font-semibold">
                        {formatMoneyBill(group.lineTotalKurus)}
                      </span>
                      {canWrite && (
                        <button
                          type="button"
                          aria-label={t("removeItem", {
                            name: group.productName,
                          })}
                          onClick={() =>
                            void handleRemoveItem(group.itemIds[0])
                          }
                          disabled={addItem.isPending || removeItem.isPending}
                          className="touch-target inline-flex items-center justify-center rounded-xl text-muted-foreground hover:bg-destructive/10 hover:text-destructive disabled:opacity-50"
                        >
                          <Trash2 aria-hidden="true" className="size-4" />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
              {currentBill?.items.length === 0 && (
                <div className="rounded-2xl border border-dashed p-5 text-center text-base text-muted-foreground">
                  {t("noItems")}
                </div>
              )}
            </div>
            <div className="mt-5 rounded-2xl bg-primary/10 p-4">
              <div className="flex items-center justify-between gap-3 text-xl font-semibold">
                <span>{t("total")}</span>
                <span>{formatMoneyBill(currentBill?.totalKurus ?? 0)}</span>
              </div>
            </div>
          </section>
        </div>
      )}

      {hasOpenBill && currentBill && canWrite && (
        <TableBillActionsMenu
          bill={currentBill}
          businessId={businessId}
          open={menuOpen}
          onOpenChange={setMenuOpen}
          freeTables={freeTables}
          mergeTargets={mergeTargets}
          onActionComplete={handleActionComplete}
        />
      )}
    </main>
  );
}
