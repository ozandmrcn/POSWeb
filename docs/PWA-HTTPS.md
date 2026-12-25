# PWA install over HTTPS

A web app can only be installed (and can use a service worker) in a **secure
context**: `https://…` or `http://localhost`. On a phone on the Tailscale tailnet,
the plain `http://ozan-…ts.net:3001` dev URL is not secure, so Brave/Chrome report
"This app cannot be installed" even when the manifest is correct. Expose the dev
server over HTTPS first.

## Local dev with Tailscale Serve

1. Start the web app on port 3001 (`npm run dev`) and the mock/real backend as
   configured.
2. Publish the web origin over HTTPS, for example:

   ```
   tailscale serve --bg 3001
   ```

   (Older Tailscale: `tailscale serve https / http://localhost:3001`.) The command
   prints the `https://<machine>.<tailnet>.ts.net` origin.

3. Open that `https://…` URL on a phone signed into the same tailnet. Chrome/Edge
   and Brave then offer "Install app" when the manifest and service worker pass
   their checks.

Do not edit backend `CORS_ORIGINS`/`WEB_URL` from this repo; if the phone calls the
backend directly, add the HTTPS web origin to the backend's settings instead.

## Production

Vercel serves the app over HTTPS, so no extra step is needed there. Keep
`start_url`/`scope` at `/` unless the app is deployed under a subpath, and make
sure the service worker is served from the root (it is: `public/sw.js`).

## What installability needs (checked by `tests/e2e/pwa-manifest.spec.ts`)

- `GET /manifest.webmanifest` returns `200` and valid JSON with `id`, `start_url`,
  `display: "standalone"`, `display_override`, `orientation: "any"`, explicit
  `any`/`maskable` icons (192/512 and 512 maskable), and shortcuts.
- Icons and `/sw.js` return `200`; `sw.js` is served as JavaScript.
- A failed navigation falls back to the static `public/offline.html` without
  caching authenticated HTML.

## Manual check (human, over HTTPS)

Brave & Chrome Android: install prompt, splash screen, standalone launch,
portrait/landscape rotation, dark/light theme, and the offline fallback after a
reload with the network off.
