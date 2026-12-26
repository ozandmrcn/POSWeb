"use client";

import { Download, MonitorSmartphone } from "lucide-react";
import { useTranslations } from "next-intl";
import { usePwaInstall } from "../hooks/use-pwa-install";

export function InstallAppButton() {
  const t = useTranslations("LocalSettings");
  const { available, canPrompt, help, install } = usePwaInstall();

  if (!available) return null;

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => void install()}
        className="flex min-h-32 items-start gap-4 rounded-3xl border bg-card p-5 text-left shadow-sm transition hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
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

      {help && (
        <p role="status" className="max-w-prose text-sm text-muted-foreground">
          {t(`installHelp.${help}`)}
        </p>
      )}
    </div>
  );
}
