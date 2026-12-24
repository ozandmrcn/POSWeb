/*
 * Public live QR menu surface (Web PLAN 13.12).
 *
 * This component deliberately uses the unauthenticated public hook and is
 * mounted outside the POS shell. It renders only the backend's live menu
 * response; prices, categories and availability are never reconstructed in
 * the browser.
 */
"use client";

import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Utensils } from "lucide-react";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { ApiError } from "@/lib/api/client";
import { useGetPublicQrMenu } from "@/features/qr-menus/hooks/use-get-public-qr-menu";

function money(value: number, currency: string, locale: string) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
  }).format(value / 100);
}

export function PublicQrMenuPageContent({ qrMenuId }: { qrMenuId: string }) {
  const t = useTranslations("PublicQrMenuPage");
  const locale = useLocale();
  const menu = useGetPublicQrMenu(qrMenuId);
  const error = menu.error;

  if (menu.isLoading) {
    return (
      <main className="min-h-dvh bg-background px-4 py-6 text-foreground">
        <div className="mx-auto max-w-md animate-pulse space-y-4">
          <div className="h-44 rounded-[2rem] bg-muted" />
          <div className="h-5 w-1/3 rounded-full bg-muted" />
          <div className="h-28 rounded-3xl bg-muted" />
          <div className="h-28 rounded-3xl bg-muted" />
        </div>
      </main>
    );
  }

  if (error instanceof ApiError && error.status === 404) {
    return <PublicState title={t("notFoundTitle")} body={t("notFoundBody")} />;
  }
  if (error instanceof ApiError && error.status === 429) {
    return (
      <PublicState
        title={t("rateLimitedTitle")}
        body={t("rateLimitedBody", { seconds: error.retryAfterSeconds ?? 30 })}
      />
    );
  }
  if (menu.isError || !menu.data) {
    return <PublicState title={t("errorTitle")} body={t("errorBody")} />;
  }

  const categories = new Map(
    menu.data.categories.map((category) => [category.id, category.name]),
  );
  const grouped = new Map<string, typeof menu.data.items>();
  for (const item of menu.data.items) {
    const key =
      typeof item.categoryId === "string" ? item.categoryId : "uncategorized";
    grouped.set(key, [...(grouped.get(key) ?? []), item]);
  }

  const categoryEntries = [...grouped.entries()];

  return (
    <main className="min-h-dvh bg-background pt-cutout px-cutout text-foreground">
      <div className="mx-auto w-full max-w-md px-4 pb-10 pt-4 sm:max-w-2xl sm:px-6 sm:pt-8">
        <header className="relative overflow-hidden rounded-[2rem] bg-primary px-5 pb-6 pt-4 text-primary-foreground shadow-xl shadow-primary/15 sm:px-8 sm:pb-8">
          <div className="absolute -right-16 -top-20 size-48 rounded-full bg-white/10" />
          <div className="relative flex items-center justify-between">
            <div className="grid size-11 place-items-center rounded-2xl bg-white/15">
              <Utensils aria-hidden="true" className="size-5" />
            </div>
            <div className="flex items-center gap-2">
              <LocaleSwitcher compact />
              <ThemeSwitcher compact />
            </div>
          </div>
          <p className="relative mt-8 text-xs font-bold uppercase tracking-[0.2em] text-primary-foreground/70">
            {t("eyebrow")}
          </p>
          <h1 className="relative mt-2 max-w-[15ch] text-4xl font-semibold leading-[0.98] tracking-tight sm:text-5xl">
            {menu.data.name}
          </h1>
          <p className="relative mt-4 text-sm text-primary-foreground/75">
            {t("itemCount", { count: menu.data.items.length })}
          </p>
        </header>

        {categoryEntries.length > 1 && (
          <nav
            aria-label={t("categoryNavigation")}
            className="sticky top-cutout z-10 -mx-4 mt-4 overflow-x-auto bg-background/90 px-4 py-2 backdrop-blur sm:-mx-6 sm:px-6"
          >
            <div className="flex w-max gap-2">
              {categoryEntries.map(([categoryId]) => (
                <a
                  key={categoryId}
                  href={`#category-${categoryId}`}
                  className="rounded-full border border-border/70 bg-card px-4 py-2.5 text-sm font-medium shadow-sm transition-colors hover:bg-accent"
                >
                  {categories.get(categoryId) ?? t("uncategorized")}
                </a>
              ))}
            </div>
          </nav>
        )}

        <div className="mt-5 space-y-8">
          {categoryEntries.map(([categoryId, items]) => (
            <section
              key={categoryId}
              aria-labelledby={`category-${categoryId}`}
            >
              <div className="mb-3 flex items-end justify-between px-1">
                <h2
                  id={`category-${categoryId}`}
                  className="text-2xl font-semibold tracking-tight"
                >
                  {categories.get(categoryId) ?? t("uncategorized")}
                </h2>
                <span className="text-xs font-medium text-muted-foreground">
                  {items.length}
                </span>
              </div>
              <div className="grid gap-3">
                {items.map((item) => (
                  <article
                    key={item.id}
                    className="flex min-w-0 items-center gap-4 rounded-3xl border border-border/70 bg-card p-3 shadow-sm transition-transform active:scale-[0.99] sm:p-4"
                  >
                    {typeof item.imageUrl === "string" ? (
                      <Image
                        src={item.imageUrl}
                        alt=""
                        width={104}
                        height={104}
                        unoptimized
                        className="size-24 shrink-0 rounded-2xl object-cover sm:size-28"
                      />
                    ) : (
                      <div
                        aria-hidden="true"
                        className="grid size-24 shrink-0 place-items-center rounded-2xl bg-muted text-3xl sm:size-28"
                      >
                        🍽️
                      </div>
                    )}
                    <div className="min-w-0 flex-1 py-1">
                      <h3 className="break-words text-lg font-semibold leading-tight">
                        {item.name}
                      </h3>
                      <p className="mt-2 text-lg font-bold text-primary">
                        {money(item.unitPriceKurus, item.currency, locale)}
                      </p>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>

        {menu.data.items.length === 0 && (
          <p className="mt-8 rounded-3xl border border-dashed p-6 text-center text-muted-foreground">
            {t("empty")}
          </p>
        )}
        <footer className="mt-10 border-t border-border/60 pt-5 text-center text-sm text-muted-foreground">
          {t("footer")}
        </footer>
      </div>
    </main>
  );
}

function PublicState({ title, body }: { title: string; body: string }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-background px-4 py-8 text-foreground">
      <section className="w-full max-w-md rounded-[2rem] border bg-card p-7 text-center shadow-xl sm:p-8">
        <div className="mx-auto grid size-14 place-items-center rounded-2xl bg-muted text-primary">
          <Utensils aria-hidden="true" className="size-6" />
        </div>
        <h1 className="mt-5 text-2xl font-semibold">{title}</h1>
        <p className="mt-3 text-base text-muted-foreground">{body}</p>
      </section>
    </main>
  );
}
