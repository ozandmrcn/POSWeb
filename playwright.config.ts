import { defineConfig } from "@playwright/test";

// `npm run e2e` (scripts/e2e.mjs) sets these to serve a production build on
// its own ports, so a dev server on 3001 can stay open. Without them the
// config behaves as in CI: a dev server on 3001 and the mock on 3199.
const isolated = process.env.E2E_ISOLATED === "1";
const webPort = Number(process.env.E2E_PORT ?? 3001);
const mockPort = Number(process.env.MOCK_BACKEND_PORT ?? 3199);
const reuseExistingServer = !process.env.CI && !isolated;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  // More workers than fast cores only slow each other down: on the 12-thread
  // development machine 4 finish sooner than 6 or 9, and leave CPU to spare.
  // Override for one run with `--workers=N`.
  workers: process.env.CI ? 1 : 4,
  reporter: "html",
  use: {
    baseURL: `http://localhost:${webPort}`,
    trace: "on-first-retry",
    // Requests that go through the service worker can slip past `page.route`.
    // Only service-worker.spec.ts turns it on.
    serviceWorkers: "block",
  },
  projects: [
    {
      name: "phone-320",
      use: { browserName: "chromium", viewport: { width: 320, height: 568 } },
    },
    {
      name: "tablet-portrait",
      use: { browserName: "chromium", viewport: { width: 768, height: 1024 } },
    },
    {
      name: "tablet-landscape",
      use: { browserName: "chromium", viewport: { width: 1024, height: 768 } },
    },
    {
      name: "desktop",
      use: { browserName: "chromium", viewport: { width: 1280, height: 800 } },
    },
  ],
  // Two servers: the mock backend (node:http, tests/e2e/mock-backend.mjs)
  // and the Next dev server pointed at it via NEXT_PUBLIC_API_URL for e2e
  // only. The mock is required because /api/auth/* route handlers run on
  // the Next server, where browser-side MSW cannot intercept their
  // backend calls (plan 3.3). Outside isolated mode, stop any dev server
  // already running on 3001 first, or reuseExistingServer would keep it (and
  // its old env, possibly the real backend) instead of the configured one.
  webServer: [
    {
      command: "node tests/e2e/mock-backend.mjs",
      url: `http://localhost:${mockPort}/health`,
      reuseExistingServer,
      timeout: 30000,
      env: { MOCK_BACKEND_PORT: String(mockPort) },
    },
    {
      command: isolated
        ? `node node_modules/next/dist/bin/next start -p ${webPort}`
        : "npm run dev",
      url: `http://localhost:${webPort}`,
      reuseExistingServer,
      timeout: 120000,
      env: { NEXT_PUBLIC_API_URL: `http://localhost:${mockPort}` },
    },
  ],
});
