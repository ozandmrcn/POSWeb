"use client";

import { Download, MonitorSmartphone, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { usePwaInstall } from "../hooks/use-pwa-install";

export function InstallAppButton() {
  const t = useTranslations("LocalSettings");
  const {
    canPrompt,
    isIOS,
    isInstalled,
    showIOSGuidance,
    prompt,
    dismissIOSGuidance,
  } = usePwaInstall();

  if (isInstalled) return null;

  const handleInstallClick = async () => {
    await prompt();
  };

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={handleInstallClick}
        disabled={!canPrompt && !isIOS}
        className={cn(
          "flex min-h-32 items-start gap-4 rounded-3xl border bg-card p-5 text-left shadow-sm transition hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          !canPrompt && !isIOS && "opacity-50 cursor-not-allowed",
        )}
        aria-label={t("installAppLabel")}
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/15 text-primary">
          <Download aria-hidden="true" className="size-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center justify-between gap-3 text-lg font-semibold">
            <span>{t("installAppLabel")}</span>
            {canPrompt && (
              <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
                <MonitorSmartphone className="size-3" />
                {t("installAppAvailable")}
              </span>
            )}
          </span>
          <span className="mt-2 block text-base text-muted-foreground">
            {t("installAppDescription")}
          </span>
        </span>
      </button>

      {isIOS && showIOSGuidance && (
        <div
          className="rounded-3xl border border-amber-300 bg-amber-50 p-4 text-left shadow-sm dark:border-amber-700 dark:bg-amber-900/30"
          role="alert"
        >
          <div className="flex items-start gap-3">
            <MonitorSmartphone className="size-5 shrink-0 mt-0.5 text-amber-700 dark:text-amber-300" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-amber-900 dark:text-amber-100">
                {t("installAppIosTitle")}
              </p>
              <p className="mt-1 text-sm text-amber-800 dark:text-amber-200">
                {t("installAppIosDescription")}
              </p>
            </div>
            <button
              type="button"
              onClick={dismissIOSGuidance}
              className="shrink-0 rounded-full p-1 text-amber-600 hover:bg-amber-200 dark:text-amber-400 dark:hover:bg-amber-800"
              aria-label={t("installAppIosDismiss")}
            >
              <X className="size-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
