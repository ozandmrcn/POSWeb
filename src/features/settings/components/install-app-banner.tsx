/*
 * The launcher's "Download the app" button. It shows in every browser; where
 * the browser has no install window it explains the steps instead. The
 * installed app never shows it.
 */
"use client";

import { Download } from "lucide-react";
import { useTranslations } from "next-intl";
import { usePwaInstall } from "../hooks/use-pwa-install";

export function InstallAppBanner() {
  const t = useTranslations("LocalSettings");
  const { available, help, install } = usePwaInstall();

  if (!available) return null;

  return (
    <div className="flex min-w-0 flex-col gap-2 sm:items-end">
      <button
        type="button"
        onClick={() => void install()}
        className="touch-target-primary flex w-full items-center justify-center gap-2 rounded-2xl bg-primary px-4 font-semibold text-primary-foreground shadow-lg shadow-primary/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:w-fit"
      >
        <Download aria-hidden="true" className="size-5" />
        {t("installAppLabel")}
      </button>
      {help && (
        <p role="status" className="max-w-prose text-sm text-muted-foreground">
          {t(`installHelp.${help}`)}
        </p>
      )}
    </div>
  );
}
