"use client";

import { useEffect, useState } from "react";
import { Download, MonitorSmartphone, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

export function InstallAppButton() {
  const t = useTranslations("LocalSettings");
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(display-mode: standalone)").matches;
  });
  const isIOS =
    typeof window !== "undefined" &&
    /iPad|iPhone|iPod/.test(navigator.userAgent) &&
    !("MSStream" in window);
  const [showIOSGuidance, setShowIOSGuidance] = useState(false);

  useEffect(() => {
    const handleBeforeInstallPrompt = (event: Event) => {
      const installEvent = event as BeforeInstallPromptEvent;
      installEvent.preventDefault();
      setDeferredPrompt(installEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener(
        "beforeinstallprompt",
        handleBeforeInstallPrompt,
      );
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") {
        console.log("[PWA] User accepted install prompt");
      } else {
        console.log("[PWA] User dismissed install prompt");
      }
      setDeferredPrompt(null);
    } else if (isIOS) {
      setShowIOSGuidance(true);
    }
  };

  const handleDismissIOSGuidance = () => {
    setShowIOSGuidance(false);
  };

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={handleInstallClick}
        disabled={!deferredPrompt && !isIOS}
        className={cn(
          "flex min-h-32 items-start gap-4 rounded-3xl border bg-card p-5 text-left shadow-sm transition hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
          !deferredPrompt && !isIOS && "opacity-50 cursor-not-allowed",
        )}
        aria-label={t("installAppLabel")}
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/15 text-primary">
          <Download aria-hidden="true" className="size-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center justify-between gap-3 text-lg font-semibold">
            <span>{t("installAppLabel")}</span>
            {deferredPrompt && (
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
              onClick={handleDismissIOSGuidance}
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

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}
