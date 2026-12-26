/*
 * Service worker guarantees (Web PLAN 16.13). The worker claims the page on the
 * first visit, which must not reload it (that would wipe a half-typed login),
 * and it must never store pages: only static assets may enter the Cache API.
 */
import { expect, test } from "@playwright/test";

test.use({ serviceWorkers: "allow" });

test("taking control keeps typed input and caches no pages", async ({
  page,
}) => {
  await page.goto("/en/login");
  await page.evaluate(() => {
    (window as unknown as { sameDocument: boolean }).sameDocument = true;
  });
  const email = page.getByLabel("Email");
  await email.fill("typing@demo.cafe");

  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  // Give a reload triggered by the takeover time to happen before asserting.
  await page.waitForTimeout(1000);

  expect(
    await page.evaluate(
      () => (window as unknown as { sameDocument?: boolean }).sameDocument,
    ),
  ).toBe(true);
  await expect(email).toHaveValue("typing@demo.cafe");

  // This navigation goes through the worker now that it controls the page.
  await page.goto("/en/pricing");
  await page.waitForLoadState("networkidle");
  const cachedPaths = await page.evaluate(async () => {
    const paths: string[] = [];
    for (const name of await caches.keys()) {
      for (const request of await (await caches.open(name)).keys()) {
        paths.push(new URL(request.url).pathname);
      }
    }
    return paths;
  });
  // The static offline fallback is the one page the worker stores on purpose.
  expect(
    cachedPaths.filter(
      (path) =>
        path !== "/offline.html" &&
        !/\.(png|svg|ico|woff2|webmanifest)$/.test(path),
    ),
  ).toEqual([]);
});
