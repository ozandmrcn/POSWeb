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
import { Link } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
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
      <main className="mx-auto min-h-dvh max-w-2xl px-4 py-8">
        <p className="text-base text-muted-foreground">{t("loading")}</p>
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

  return (
    <main className="min-h-dvh bg-background text-foreground">
      <div className="mx-auto w-full max-w-2xl px-4 py-6 sm:px-6 sm:py-10">
        <header className="rounded-3xl border bg-card p-6 text-center shadow-sm sm:p-8">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
            {t("eyebrow")}
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
            {menu.data.name}
          </h1>
          <div className="mt-5 flex justify-center gap-2 text-sm">
            <Link
              href={`/qr-menu/${qrMenuId}`}
              locale="en"
              className="min-h-11 rounded-full border px-4 py-2"
            >
              EN
            </Link>
            <Link
              href={`/qr-menu/${qrMenuId}`}
              locale="tr"
              className="min-h-11 rounded-full border px-4 py-2"
            >
              TR
            </Link>
          </div>
        </header>

        <div className="mt-6 grid gap-6">
          {[...grouped.entries()].map(([categoryId, items]) => (
            <section
              key={categoryId}
              aria-labelledby={`category-${categoryId}`}
            >
              <h2
                id={`category-${categoryId}`}
                className="mb-3 px-1 text-2xl font-semibold"
              >
                {categories.get(categoryId) ?? t("uncategorized")}
              </h2>
              <div className="grid gap-3">
                {items.map((item) => (
                  <article
                    key={item.id}
                    className="flex min-w-0 items-center gap-4 rounded-2xl border bg-card p-4 shadow-sm"
                  >
                    {typeof item.imageUrl === "string" ? (
                      <Image
                        src={item.imageUrl}
                        alt=""
                        width={80}
                        height={80}
                        unoptimized
                        className="size-20 shrink-0 rounded-xl object-cover"
                      />
                    ) : (
                      <div
                        aria-hidden="true"
                        className="grid size-20 shrink-0 place-items-center rounded-xl bg-muted text-2xl"
                      >
                        🍽️
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <h3 className="break-words text-lg font-semibold">
                        {item.name}
                      </h3>
                      <p className="mt-1 text-lg font-medium text-primary">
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
          <p className="mt-8 rounded-2xl border border-dashed p-6 text-center text-muted-foreground">
            {t("empty")}
          </p>
        )}
        <footer className="mt-8 text-center text-sm text-muted-foreground">
          {t("footer")}
        </footer>
      </div>
    </main>
  );
}

function PublicState({ title, body }: { title: string; body: string }) {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-8">
      <section className="w-full max-w-lg rounded-3xl border bg-card p-6 text-center shadow-sm sm:p-8">
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="mt-3 text-base text-muted-foreground">{body}</p>
      </section>
    </main>
  );
}
