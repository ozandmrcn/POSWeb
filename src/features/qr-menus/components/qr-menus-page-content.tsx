/*
 * Optional QR menu application (Web PLAN 12.4). The backend always returns
 * inline QR data, while object storage may be disabled; the UI therefore
 * renders menu identity and public paths without assuming a CDN URL exists.
 */
"use client";

import { QrCode } from "lucide-react";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { EmptyState } from "@/components/empty-state";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { useMe } from "@/features/auth/hooks/use-me";
import { useListQrMenus } from "@/features/qr-menus/hooks/use-list-qr-menus";
import { ApiError } from "@/lib/api/client";
import { useSessionState } from "@/lib/session/use-session-state";

function isFeatureDisabled(error: unknown) {
  return (
    error instanceof ApiError &&
    (error.status === 503 || error.code === "FEATURE_DISABLED")
  );
}

export function QrMenusPageContent() {
  const t = useTranslations("QrMenusPage");
  const sessionState = useSessionState();
  const me = useMe({ enabled: sessionState.status === "signed-in" });
  const businessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;
  const menus = useListQrMenus({
    businessId,
    enabled: sessionState.status === "signed-in" && Boolean(businessId),
  });

  if (me.isLoading || menus.isLoading)
    return <PosOsLoader label={t("loading")} fullScreen={false} />;
  if (isFeatureDisabled(menus.error)) {
    return (
      <Banner
        variant="info"
        title={t("featureDisabledTitle")}
        description={t("featureDisabledBody")}
      />
    );
  }
  if (me.isError || menus.isError) {
    return (
      <Banner
        variant="error"
        title={t("errorTitle")}
        description={t("errorBody")}
      />
    );
  }

  const items = menus.data?.data ?? [];
  const readOnly =
    me.data?.businessStatus === "CANCELLED" ||
    me.data?.businessStatus === "EXPIRED";
  return (
    <main
      data-qr-menus-workspace="true"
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
      {items.length === 0 ? (
        <EmptyState
          icon={QrCode}
          title={t("emptyTitle")}
          description={t("emptyBody")}
        />
      ) : (
        <section
          aria-label={t("listLabel")}
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {items.map((menu) => (
            <article
              key={menu.id}
              className="rounded-3xl border bg-card p-5 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate text-xl font-semibold">
                    {menu.name}
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {menu.isActive ? t("active") : t("inactive")}
                  </p>
                </div>
                <QrCode
                  aria-hidden="true"
                  className="size-6 shrink-0 text-primary"
                />
              </div>
              <a
                href={
                  typeof menu.menuUrl === "string"
                    ? menu.menuUrl
                    : menu.menuPath
                }
                target="_blank"
                rel="noreferrer"
                className="mt-5 block truncate text-base font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {menu.menuPath}
              </a>
              <p className="mt-3 text-sm text-muted-foreground">
                {t("productCount", { count: menu.productIds.length })}
              </p>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}
