/*
 * Optional stock application (Web PLAN 12.4). Stock is an opt-in backend
 * capability per product, so an empty low-stock list is a valid state rather
 * than a failure. Reads remain available in READ_ONLY businesses; write
 * controls are intentionally not presented by this read-focused surface.
 */
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { PackageSearch } from "lucide-react";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { EmptyState } from "@/components/empty-state";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useMe } from "@/features/auth/hooks/use-me";
import { useListProducts } from "@/features/menu/hooks/use-list-products";
import { useAdjustStock } from "@/features/stock/hooks/use-adjust-stock";
import { useGetLowStock } from "@/features/stock/hooks/use-get-low-stock";
import { useListStockMovements } from "@/features/stock/hooks/use-list-stock-movements";
import { ApiError } from "@/lib/api/client";
import type { ListStockMovementsResponse } from "@/lib/api/types";
import { useSessionState } from "@/lib/session/use-session-state";

function isFeatureDisabled(error: unknown) {
  return (
    error instanceof ApiError &&
    (error.status === 503 || error.code === "FEATURE_DISABLED")
  );
}

export function StockPageContent() {
  const t = useTranslations("StockPage");
  const sessionState = useSessionState();
  const me = useMe({ enabled: sessionState.status === "signed-in" });
  const businessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;
  const enabled = sessionState.status === "signed-in" && Boolean(businessId);
  const [movementCursor, setMovementCursor] = useState<string | undefined>();
  const products = useListProducts({ businessId, enabled, limit: 100 });
  const lowStock = useGetLowStock({ businessId, enabled });
  const movements = useListStockMovements({
    businessId,
    enabled,
    limit: 10,
    cursor: movementCursor,
  });
  const adjustStock = useAdjustStock({ businessId });
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [mode, setMode] = useState<"DELTA" | "COUNT">("DELTA");
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");
  const [adjustError, setAdjustError] = useState<string | null>(null);
  const [serverQuantities, setServerQuantities] = useState<
    Record<string, number>
  >({});
  const [movementPages, setMovementPages] = useState<
    ListStockMovementsResponse[]
  >([]);
  const lastMovementData = useRef<typeof movements.data>(undefined);
  const loadedMovementCursor = useRef<string | undefined>(undefined);

  const trackedProducts = useMemo(
    () => (products.data?.data ?? []).filter((product) => product.trackStock),
    [products.data?.data],
  );
  const selectedProduct = trackedProducts.find(
    (product) => product.id === selectedProductId,
  );
  const displayedQuantity = selectedProduct
    ? (serverQuantities[selectedProduct.id] ?? selectedProduct.stockQuantity)
    : null;

  useEffect(() => {
    if (movements.data && movements.data !== lastMovementData.current) {
      lastMovementData.current = movements.data;
      // Cursor pages arrive from the server; keep already loaded ledger rows visible.
      setMovementPages((pages) => {
        const isRefetch = movementCursor === loadedMovementCursor.current;
        if (isRefetch) {
          return movementCursor
            ? [...pages.slice(0, -1), movements.data]
            : [movements.data];
        }
        return [...pages, movements.data];
      });
      loadedMovementCursor.current = movementCursor;
    }
  }, [movements.data, movementCursor]);

  const movementItems = movementPages.flatMap((page) => page?.data ?? []);
  const hasMoreMovements = movementPages.at(-1)?.meta.hasMore ?? false;
  const nextMovementCursor = movementPages.at(-1)?.meta.nextCursor ?? undefined;

  if (
    me.isLoading ||
    products.isLoading ||
    lowStock.isLoading ||
    movements.isLoading
  ) {
    return <PosOsLoader label={t("loading")} />;
  }

  const featureDisabled =
    isFeatureDisabled(lowStock.error) || isFeatureDisabled(movements.error);
  if (featureDisabled) {
    return (
      <Banner
        variant="info"
        title={t("featureDisabledTitle")}
        description={t("featureDisabledBody")}
      />
    );
  }
  if (me.isError || products.isError || lowStock.isError || movements.isError) {
    return (
      <Banner
        variant="error"
        title={t("errorTitle")}
        description={t("errorBody")}
      />
    );
  }

  const lowItems = lowStock.data?.data ?? [];
  const readOnly =
    me.data?.businessStatus === "CANCELLED" ||
    me.data?.businessStatus === "EXPIRED";
  const canAdjust =
    !readOnly &&
    (me.data?.userRole === "OWNER" ||
      me.data?.userRole === "MANAGER" ||
      me.data?.userRole === "CASHIER") &&
    me.data?.businessStatus === "ACTIVE";

  const openAdjustment = (productId = trackedProducts[0]?.id ?? "") => {
    setSelectedProductId(productId);
    setMode("DELTA");
    setQuantity("");
    setReason("");
    setAdjustError(null);
    setAdjustOpen(true);
  };

  const submitAdjustment = async () => {
    const parsedQuantity = Number(quantity);
    if (
      !selectedProductId ||
      !Number.isInteger(parsedQuantity) ||
      !reason.trim()
    ) {
      setAdjustError(t("adjustValidation"));
      return;
    }
    if (mode === "DELTA" && parsedQuantity === 0) {
      setAdjustError(t("deltaNonZero"));
      return;
    }
    if (mode === "COUNT" && parsedQuantity < 0) {
      setAdjustError(t("countNonNegative"));
      return;
    }
    setAdjustError(null);
    try {
      const result = await adjustStock.mutateAsync({
        productId: selectedProductId,
        mode,
        quantity: parsedQuantity,
        reason: reason.trim(),
      });
      setServerQuantities((current) => ({
        ...current,
        [selectedProductId]: result.stockQuantity,
      }));
      setAdjustOpen(false);
    } catch (error: unknown) {
      setAdjustError(
        error instanceof ApiError && error.code === "STOCK_TRACKING_DISABLED"
          ? t("trackingDisabled")
          : t("adjustFailed"),
      );
    }
  };

  return (
    <main
      data-stock-workspace="true"
      className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-5 px-4 py-5 pb-8 sm:gap-6 sm:px-6 sm:py-8"
    >
      <header className="rounded-3xl border bg-card/80 p-5 shadow-sm sm:p-7">
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
          {t("eyebrow")}
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
          {t("title")}
        </h1>
        <p className="mt-3 max-w-prose text-base leading-7 text-muted-foreground">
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
      <section className="rounded-3xl border bg-card/80 p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-2xl font-semibold">{t("adjustTitle")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("adjustBody")}
            </p>
          </div>
          <Button
            type="button"
            size="lg"
            onClick={() => openAdjustment()}
            disabled={!canAdjust || trackedProducts.length === 0}
          >
            {t("adjustStock")}
          </Button>
        </div>
        {trackedProducts.length === 0 && (
          <p className="mt-4 text-sm text-muted-foreground">
            {t("noTrackedProducts")}
          </p>
        )}
        {trackedProducts.length > 0 && (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {trackedProducts.map((product) => (
              <button
                key={product.id}
                type="button"
                className="min-h-20 rounded-2xl border bg-background p-4 text-left transition-colors hover:border-primary/50 disabled:cursor-not-allowed disabled:opacity-60"
                onClick={() => openAdjustment(product.id)}
                disabled={!canAdjust}
              >
                <span className="block truncate font-semibold">
                  {product.name}
                </span>
                <span className="mt-1 block text-2xl font-semibold">
                  {serverQuantities[product.id] ?? product.stockQuantity}
                </span>
                <span className="text-sm text-muted-foreground">
                  {t("unitsRemaining", {
                    threshold:
                      typeof product.lowStockThreshold === "number"
                        ? product.lowStockThreshold
                        : 0,
                  })}
                </span>
              </button>
            ))}
          </div>
        )}
      </section>
      <section aria-labelledby="low-stock-title" className="space-y-3">
        <h2 id="low-stock-title" className="text-2xl font-semibold">
          {t("lowStockTitle")}
        </h2>
        {lowItems.length === 0 ? (
          <EmptyState
            icon={PackageSearch}
            title={t("emptyTitle")}
            description={t("emptyBody")}
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {lowItems.map((item) => (
              <article
                key={item.productId}
                className="rounded-3xl border bg-card p-5 shadow-sm"
              >
                <button
                  type="button"
                  className="block min-h-11 max-w-full truncate text-left text-lg font-semibold underline-offset-4 hover:underline"
                  onClick={() => openAdjustment(item.productId)}
                  disabled={!canAdjust}
                >
                  {item.productName}
                </button>
                <p className="mt-3 text-3xl font-semibold">
                  {item.stockQuantity}
                </p>
                <p className="text-sm text-muted-foreground">
                  {t("unitsRemaining", { threshold: item.lowStockThreshold })}
                </p>
                <p className="mt-3 text-sm font-medium text-destructive">
                  {t("shortfall", { count: item.shortfall })}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>
      <section aria-labelledby="movement-title" className="space-y-3">
        <h2 id="movement-title" className="text-2xl font-semibold">
          {t("movementTitle")}
        </h2>
        {movementItems.length === 0 ? (
          <EmptyState
            icon={PackageSearch}
            title={t("movementEmptyTitle")}
            description={t("movementEmptyBody")}
          />
        ) : (
          <div className="grid gap-2">
            {movementItems.map((movement) => (
              <div
                key={movement.id}
                className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border bg-card p-4"
              >
                <div className="min-w-0">
                  <p className="truncate text-base font-medium">
                    {movement.reason}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {movement.type === "SALE" ? t("sale") : t("adjustment")}
                  </p>
                </div>
                <span className="shrink-0 text-base font-semibold">
                  {movement.quantityDelta > 0 ? "+" : ""}
                  {movement.quantityDelta}
                </span>
              </div>
            ))}
          </div>
        )}
        {hasMoreMovements && (
          <Button
            type="button"
            variant="outline"
            size="lg"
            onClick={() => setMovementCursor(nextMovementCursor)}
            disabled={movements.isFetching}
          >
            {movements.isFetching ? t("loadingMore") : t("loadMore")}
          </Button>
        )}
      </section>
      <Dialog open={adjustOpen} onOpenChange={setAdjustOpen}>
        <DialogContent
          closeLabel={t("close")}
          className="max-h-[88dvh] overflow-y-auto rounded-t-[2rem] md:rounded-[2rem]"
        >
          <DialogHeader>
            <DialogTitle>{t("adjustTitle")}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-2">
            <label className="grid gap-2 text-base font-medium">
              {t("productLabel")}
              <select
                value={selectedProductId}
                onChange={(event) => setSelectedProductId(event.target.value)}
                className="min-h-12 rounded-2xl border bg-background px-4 text-base"
              >
                {trackedProducts.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name}
                  </option>
                ))}
              </select>
            </label>
            <p className="text-sm text-muted-foreground">
              {t("currentQuantity", { count: displayedQuantity ?? 0 })}
            </p>
            <label className="grid gap-2 text-base font-medium">
              {t("modeLabel")}
              <select
                value={mode}
                onChange={(event) =>
                  setMode(event.target.value as "DELTA" | "COUNT")
                }
                className="min-h-12 rounded-2xl border bg-background px-4 text-base"
              >
                <option value="DELTA">{t("delta")}</option>
                <option value="COUNT">{t("count")}</option>
              </select>
            </label>
            <label className="grid gap-2 text-base font-medium">
              {mode === "DELTA"
                ? t("deltaQuantityLabel")
                : t("countQuantityLabel")}
              <input
                type="number"
                step="1"
                value={quantity}
                onChange={(event) => setQuantity(event.target.value)}
                className="min-h-12 rounded-2xl border bg-background px-4 text-base"
              />
            </label>
            <label className="grid gap-2 text-base font-medium">
              {t("reasonLabel")}
              <textarea
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                maxLength={200}
                className="min-h-24 rounded-2xl border bg-background px-4 py-3 text-base"
              />
            </label>
            {adjustError && (
              <p className="text-sm text-destructive">{adjustError}</p>
            )}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => setAdjustOpen(false)}
            >
              {t("cancel")}
            </Button>
            <Button
              type="button"
              size="lg"
              onClick={() => void submitAdjustment()}
              disabled={adjustStock.isPending}
            >
              {adjustStock.isPending ? t("saving") : t("save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
