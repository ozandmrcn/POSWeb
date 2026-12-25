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

const getIsIOS = () =>
  /iPad|iPhone|iPod/.test(navigator.userAgent) && !("MSStream" in window);

export interface UsePwaInstallResult {
  status: "idle" | "promptable" | "installed";
  canPrompt: boolean;
  isIOS: boolean;
  isInstalled: boolean;
  showIOSGuidance: boolean;
  prompt: () => Promise<"accepted" | "dismissed" | null>;
  dismissIOSGuidance: () => void;
}

export function usePwaInstall(): UsePwaInstallResult {
  // The server renders "nothing to install"; the browser's answer follows.
  const deferredPrompt = useSyncExternalStore(
    subscribePwaInstall,
    getDeferredPrompt,
    () => null,
  );
  const isInstalled = useSyncExternalStore(
    subscribePwaInstall,
    getIsInstalled,
    () => false,
  );
  const isIOS = useSyncExternalStore(
    subscribePwaInstall,
    getIsIOS,
    () => false,
  );
  const [showIOSGuidance, setShowIOSGuidance] = useState(false);

  const prompt = useCallback(async (): Promise<
    "accepted" | "dismissed" | null
  > => {
    if (!deferredPrompt) {
      if (isIOS) {
        setShowIOSGuidance(true);
        return null;
      }
      return null;
    }
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    return outcome;
  }, [deferredPrompt, isIOS]);

  const dismissIOSGuidance = useCallback(() => setShowIOSGuidance(false), []);

  return {
    status: isInstalled ? "installed" : deferredPrompt ? "promptable" : "idle",
    canPrompt: !isInstalled && Boolean(deferredPrompt),
    isIOS,
    isInstalled,
    showIOSGuidance,
    prompt,
    dismissIOSGuidance,
  };
}
