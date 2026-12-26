/*
 * Public live QR menu surface (Web PLAN 13.12).
 *
 * This component deliberately uses the unauthenticated public hook and is
 * mounted outside the POS shell. It renders only the backend's live menu
 * response; prices, categories and availability are never reconstructed in
 * the browser.
 */
"use client";

import { useTranslations } from "next-intl";
import { Utensils } from "lucide-react";
import { LocaleSwitcher } from "@/components/locale-switcher";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { MenuView } from "@/features/public-menu/menu-view";
import type { PublicMenu } from "@/features/public-menu/types";
import { ApiError } from "@/lib/api/client";
import type { PublicQrMenuResponse } from "@/lib/api/types";
import { useGetPublicQrMenu } from "@/features/qr-menus/hooks/use-get-public-qr-menu";

export function PublicQrMenuPageContent({
  qrMenuId,
  initialData,
}: {
  qrMenuId: string;
  /** The menu read on the server, so the first paint already shows it. */
  initialData?: PublicQrMenuResponse;
}) {
  const t = useTranslations("PublicQrMenuPage");
  const menu = useGetPublicQrMenu(qrMenuId, { initialData });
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

  return (
    <MenuView
      menu={menu.data as unknown as PublicMenu}
      headerExtra={
        <div className="flex items-center gap-2">
          <LocaleSwitcher compact />
          <ThemeSwitcher compact />
        </div>
      }
    />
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
