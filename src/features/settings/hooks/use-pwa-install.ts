"use client";

/*
 * PWA install state (Web PLAN 28.3): captures `beforeinstallprompt`, tracks
 * whether the app is already running standalone, and exposes the iOS
 * "Share → Add to Home Screen" fallback. The hook only decides what to show;
 * it never stores tokens or tenant data.
 */
import { useCallback, useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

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
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(display-mode: standalone)").matches,
  );
  const [showIOSGuidance, setShowIOSGuidance] = useState(false);
  const isIOS =
    typeof window !== "undefined" &&
    /iPad|iPhone|iPod/.test(navigator.userAgent) &&
    !("MSStream" in window);

  useEffect(() => {
    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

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
