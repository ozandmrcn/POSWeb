/*
 * Verifies that every authenticated POS route shares the unified floating
 * bottom OS dock across all viewports (320px phones up to desktop) without a
 * left sidebar and without horizontal overflow.
 */
import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow } from "./overflow";

const APP_ROUTES = [
  "/dashboard",
  "/tables",
  "/bills",
  "/menu",
  "/analytics",
  "/staff",
  "/profile",
  "/subscription",
  "/signed-in",
] as const;

test("all authenticated POS routes share the bottom OS dock with no left sidebar", async ({
  page,
}) => {
  // One test opens every POS route, and a cold dev server compiles each one.
  test.slow();
  await page.goto("/tr/login");
  await page.getByLabel("E-posta").fill("realtime@demo.cafe");
  await page.getByRole("textbox", { name: "Parola" }).fill("Demo!2345");
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await page.waitForURL("**/tr/dashboard");

  for (const route of APP_ROUTES) {
    await page.goto(`/tr${route}`);
    const dock = page.locator('[data-os-dock="true"]');
    await expect(dock).toHaveCount(1);
    await expect(dock).toBeVisible();
    await expect(page.locator('[data-app-nav="side"]')).toHaveCount(0);

    // Home plus the seven default navbar apps an OWNER sees. The dev server
    // adds a notification test link that production builds do not have.
    const links = dock.locator('a:not([href*="notification-test"])');
    await expect(links).toHaveCount(8);
    const linkCount = await links.count();
    for (let i = 0; i < linkCount; i++) {
      const box = await links.nth(i).boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }

    if ((page.viewportSize()?.width ?? 0) >= 768) {
      const dockMetrics = await dock.evaluate((element) => ({
        clientWidth: element.clientWidth,
        scrollWidth: element.scrollWidth,
      }));
      expect(dockMetrics.scrollWidth).toBeLessThanOrEqual(
        dockMetrics.clientWidth,
      );
    }

    await expectNoHorizontalOverflow(page);
  }
});
