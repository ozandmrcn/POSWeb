/*
 * Optional stock application (Web PLAN 12.4). Stock is an opt-in backend
 * capability per product, so an empty low-stock list is a valid state rather
 * than a failure. Reads remain available in READ_ONLY businesses; write
 * controls are intentionally not presented by this read-focused surface.
 */
"use client";

import { PackageSearch } from "lucide-react";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { EmptyState } from "@/components/empty-state";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { useMe } from "@/features/auth/hooks/use-me";
import { useGetLowStock } from "@/features/stock/hooks/use-get-low-stock";
import { useListStockMovements } from "@/features/stock/hooks/use-list-stock-movements";
import { ApiError } from "@/lib/api/client";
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
  const lowStock = useGetLowStock({ businessId, enabled });
  const movements = useListStockMovements({ businessId, enabled, limit: 10 });

  if (me.isLoading || lowStock.isLoading || movements.isLoading) {
    return <PosOsLoader label={t("loading")} fullScreen={false} />;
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
  if (me.isError || lowStock.isError || movements.isError) {
    return (
      <Banner
        variant="error"
        title={t("errorTitle")}
        description={t("errorBody")}
      />
    );
  }

  const lowItems = lowStock.data?.data ?? [];
  const movementItems = movements.data?.data ?? [];
  const readOnly =
    me.data?.businessStatus === "CANCELLED" ||
    me.data?.businessStatus === "EXPIRED";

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
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {lowItems.map((item) => (
              <article
                key={item.productId}
                className="rounded-3xl border bg-card p-5 shadow-sm"
              >
                <h3 className="truncate text-lg font-semibold">
                  {item.productName}
                </h3>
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
                    {movement.type}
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
      </section>
    </main>
  );
}
