/*
 * Registers the installability service worker (`public/sw.js`).
 *
 * The page is deliberately never reloaded when a worker takes control. The
 * worker claims open pages on the very first visit, so a reload there would
 * wipe whatever the user is typing (for example the login form) or interrupt a
 * bill. Nothing goes stale without it: the worker never serves cached pages.
 */
"use client";

import { useEffect } from "react";
// Imported here so the install prompt is caught on the first page load.
import "@/features/settings/pwa-install-store";

export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .catch((error: unknown) => {
        // The app works without the worker; only installability is lost.
        console.error("[SW] Registration failed:", error);
      });
  }, []);

  return null;
}
