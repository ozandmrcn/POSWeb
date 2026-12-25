/*
 * The launcher's "Download the app" button. It only shows when pressing it can
 * do something: the browser offered an install prompt, or on iOS, where the
 * steps have to be done by hand. An installed app never shows it.
 */
"use client";

import { Download } from "lucide-react";
import { useTranslations } from "next-intl";
import { usePwaInstall } from "../hooks/use-pwa-install";

export function InstallAppBanner() {
  const t = useTranslations("LocalSettings");
  const { canPrompt, isIOS, isInstalled, showIOSGuidance, prompt } =
    usePwaInstall();

  if (isInstalled || (!canPrompt && !isIOS)) return null;

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <button
        type="button"
        onClick={() => void prompt()}
        className="touch-target-primary flex w-full items-center justify-center gap-2 rounded-2xl bg-primary px-4 font-semibold text-primary-foreground shadow-lg shadow-primary/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring sm:w-fit sm:self-end"
      >
        <Download aria-hidden="true" className="size-5" />
        {t("installAppLabel")}
      </button>
      {showIOSGuidance && (
        <p role="status" className="text-sm text-muted-foreground">
          {t("installAppIosDescription")}
        </p>
      )}
    </div>
  );
}
