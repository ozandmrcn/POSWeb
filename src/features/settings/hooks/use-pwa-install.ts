"use client";

/*
 * PWA install state (Web PLAN 28.3): captures `beforeinstallprompt`, tracks
 * whether the app is already running standalone, and exposes the iOS
 * "Share → Add to Home Screen" fallback. The hook only decides what to show;
 * it never stores tokens or tenant data.
 */
import { useCallback, useState, useSyncExternalStore } from "react";
import {
  getDeferredPrompt,
  getIsInstalled,
  setDeferredPrompt,
  subscribePwaInstall,
} from "../pwa-install-store";

/* Which written steps to show when the browser offers no install window. */
export type InstallHelp = "insecure" | "ios" | "safari" | "firefox" | "menu";

export function getInstallHelp(
  userAgent: string,
  isSecureContext: boolean,
): InstallHelp {
  if (!isSecureContext) return "insecure";
  if (/iPad|iPhone|iPod/.test(userAgent)) return "ios";
  if (/Firefox\//.test(userAgent) && !/Android/.test(userAgent)) {
    return "firefox";
  }
  // Every Chromium browser also says "Safari" in its user agent.
  if (/Safari\//.test(userAgent) && !/Chrom|Android/.test(userAgent)) {
    return "safari";
  }
  return "menu";
}

/*
 * One press of an install button: the browser's own window when it offered
 * one, written steps everywhere else. `available` is false on the server and in
 * the installed app.
 */
export function usePwaInstall() {
  const deferredPrompt = useSyncExternalStore(
    subscribePwaInstall,
    getDeferredPrompt,
    () => null,
  );
  // The server answers "installed" so nothing is drawn before the browser does.
  const isInstalled = useSyncExternalStore(
    subscribePwaInstall,
    getIsInstalled,
    () => true,
  );
  const [help, setHelp] = useState<InstallHelp | null>(null);

  const install = useCallback(async (): Promise<
    "accepted" | "dismissed" | null
  > => {
    if (!deferredPrompt) {
      setHelp(getInstallHelp(navigator.userAgent, window.isSecureContext));
      return null;
    }
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    return outcome;
  }, [deferredPrompt]);

  return {
    available: !isInstalled,
    canPrompt: !isInstalled && Boolean(deferredPrompt),
    help,
    install,
  };
}
