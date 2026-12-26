/*
 * Minimal service worker for PWA installability.
 * Security: This service worker MUST NOT cache:
 * - Access/refresh tokens (stored in httpOnly cookies, never in Cache API)
 * - Authenticated API responses (all API calls require valid tokens)
 * - Tenant/business data (backend is source of truth, client is online-only per D10)
 *
 * The service worker only exists to satisfy PWA installability requirements.
 * It performs no caching of dynamic content and passes all fetches through.
 */

// v1 also stored pages; the new name makes `activate` delete that cache.
const CACHE_NAME = "posweb-static-v4";
const STATIC_ASSETS = ["/manifest.webmanifest", "/offline.html"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch(() => {
        // Ignore failures - static assets may not exist in all environments
        console.log("[SW] Some static assets could not be cached");
      });
    }),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      );
    }),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Only handle same-origin GET requests
  if (request.method !== "GET" || url.origin !== location.origin) {
    return;
  }

  // Never cache API routes - always fetch from network
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/v1/")) {
    return;
  }

  // Navigation requests go to the network and only fall back to the static
  // offline page when the network fails. The navigation response itself is
  // never stored, so no authenticated or tenant HTML reaches the Cache API
  // (D10 online-only rule).
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cached = await caches.match("/offline.html");
        return (
          cached ??
          new Response("Offline", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          })
        );
      }),
    );
    return;
  }

  // The manifest describes the installed app, so a new version must reach it:
  // network first, the stored copy only when offline.
  if (url.pathname === "/manifest.webmanifest") {
    event.respondWith(fetch(request).catch(() => caches.match(request)));
    return;
  }

  // Never cache authenticated pages (they have dynamic content)
  // The app shell pages are served with no-store or dynamic rendering
  // For static assets (icons, manifest, fonts), use cache-first
  const isStaticAsset =
    url.pathname.endsWith(".png") ||
    url.pathname.endsWith(".svg") ||
    url.pathname.endsWith(".ico") ||
    url.pathname.endsWith(".woff2");

  if (isStaticAsset) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
          }
          return response;
        });
      }),
    );
    return;
  }

  // Everything else (pages, RSC payloads, scripts) goes straight to the network
  // and is never stored, so no authenticated screen ends up in the Cache API.
});

self.addEventListener("message", (event) => {
  if (event.data === "skipWaiting") {
    self.skipWaiting();
  }
});

/*
 * Push messages (backend Phase 32). Only what the message itself carries is
 * shown; nothing is stored. A repeated id is ignored, and no notice is shown
 * while a window of the app is in front (the app already shows it).
 */
const seen = [];

self.addEventListener("push", (event) => {
  let message = null;
  try {
    message = event.data && event.data.json();
  } catch {
    return;
  }
  if (!message) return;
  const data = message.data || {};
  if (data.id) {
    if (seen.includes(data.id)) return;
    seen.push(data.id);
    if (seen.length > 100) seen.shift();
  }
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windows) => {
        if (windows.some((client) => client.focused)) return undefined;
        return self.registration.showNotification(message.title, {
          body: message.body,
          icon: "/icon-192.png",
          tag: data.id,
          data,
        });
      }),
  );
});

/* Only fixed paths of this app; the message never supplies an address. */
function targetOf(data) {
  if (data.callReason) return "/requests?view=calls";
  if (data.requestId) return "/requests";
  if (data.billId) return "/orders";
  return "/dashboard";
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = targetOf(event.notification.data || {});
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windows) => {
        const open = windows[0];
        if (open) {
          return open
            .navigate(target)
            .then((client) => client && client.focus());
        }
        return self.clients.openWindow(target);
      }),
  );
});
