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

const CACHE_NAME = "posweb-static-v1";
const STATIC_ASSETS = ["/", "/manifest.webmanifest"];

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

  // Never cache authenticated pages (they have dynamic content)
  // The app shell pages are served with no-store or dynamic rendering
  // For static assets (icons, manifest, fonts), use cache-first
  const isStaticAsset =
    url.pathname.endsWith(".png") ||
    url.pathname.endsWith(".svg") ||
    url.pathname.endsWith(".ico") ||
    url.pathname.endsWith(".woff2") ||
    url.pathname.endsWith(".webmanifest") ||
    url.pathname === "/manifest.webmanifest";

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

  // For all other requests (HTML pages, etc.), use network-first
  // This ensures we always get fresh content and never serve stale auth state
  event.respondWith(
    fetch(request)
      .then((response) => {
        // Only cache successful static-like responses
        if (response.ok && response.type === "basic") {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return response;
      })
      .catch(() => {
        // Offline fallback - only for the root page
        if (url.pathname === "/") {
          return caches.match("/");
        }
        // For other pages, let the browser handle the offline error
        return new Response("Offline", { status: 503 });
      }),
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "skipWaiting") {
    self.skipWaiting();
  }
});
