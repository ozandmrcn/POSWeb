/*
 * PWA installability (Web PLAN 28.1/28.4): the manifest exposes the fields
 * Chromium/Brave need for the install sheet, every icon resolves, the worker
 * is served with a JavaScript MIME type, and a failed navigation falls back to
 * the static offline page. No authenticated data is involved.
 */
import { expect, test } from "@playwright/test";

test.use({ serviceWorkers: "allow" });

test("manifest is installable with explicit icons, shortcuts and orientation", async ({
  page,
}) => {
  await page.goto("/en/pricing");
  const response = await page.request.get("/manifest.webmanifest");
  expect(response.ok()).toBeTruthy();
  expect(response.headers()["content-type"]).toContain("manifest");

  const manifest = await response.json();
  expect(manifest.id).toBe("/");
  expect(manifest.start_url).toBe("/");
  expect(manifest.display).toBe("standalone");
  expect(manifest.display_override).toContain("standalone");
  expect(manifest.orientation).toBe("any");
  expect(manifest.theme_color).toMatch(/^#[0-9a-f]{6}$/i);
  expect(manifest.background_color).toMatch(/^#[0-9a-f]{6}$/i);

  const anyIcons = manifest.icons.filter((icon: { purpose?: string }) =>
    (icon.purpose ?? "any").includes("any"),
  );
  const maskable = manifest.icons.filter(
    (icon: { purpose?: string }) => icon.purpose === "maskable",
  );
  expect(anyIcons.map((icon: { sizes: string }) => icon.sizes)).toEqual(
    expect.arrayContaining(["192x192", "512x512"]),
  );
  expect(maskable).toHaveLength(1);
  expect(maskable[0].sizes).toBe("512x512");

  expect(
    manifest.shortcuts.map((shortcut: { url: string }) => shortcut.url),
  ).toEqual(expect.arrayContaining(["/tables", "/orders", "/reports"]));

  for (const icon of manifest.icons as { src: string }[]) {
    const iconResponse = await page.request.get(icon.src);
    expect(iconResponse.ok()).toBeTruthy();
    expect(iconResponse.headers()["content-type"]).toContain("image/png");
  }
});

test("service worker is served as JavaScript and defines the offline fallback", async ({
  page,
}) => {
  await page.goto("/en/pricing");
  const response = await page.request.get("/sw.js");
  expect(response.ok()).toBeTruthy();
  expect(response.headers()["content-type"] ?? "").toContain("javascript");
  const source = await response.text();
  expect(source).toContain("/offline.html");
  expect(source).toContain('request.mode === "navigate"');
});

test("a failed navigation serves the offline page through the worker", async ({
  context,
  page,
}) => {
  await page.goto("/en/pricing");
  // The first document is not controlled until a later navigation, so reload
  // once and wait for the worker to take over before going offline.
  await page.reload();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);

  await context.setOffline(true);
  const response = await page.goto("/en/pricing");
  expect(response?.status()).toBe(200);
  expect(await page.content()).toContain("Offline");
  await context.setOffline(false);
});
