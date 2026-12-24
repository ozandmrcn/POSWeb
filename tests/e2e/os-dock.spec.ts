/*
 * Verifies that every authenticated POS route shares the unified bottom OS dock
 * across all viewports (320px phones up to desktop) without a left sidebar and
 * without horizontal overflow, and that the dock is a square edge-to-edge bar on
 * phones and wherever its apps do not fit.
 */
import { expect, test, type Page } from "@playwright/test";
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

async function signIn(page: Page) {
  await page.goto("/tr/login");
  await page.getByLabel("E-posta").fill("realtime@demo.cafe");
  await page.getByRole("textbox", { name: "Parola" }).fill("Demo!2345");
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await page.waitForURL("**/tr/dashboard");
}

/** Reads the dock's shape and asserts it matches the expected one. */
async function expectDockShape(page: Page, shape: "square" | "floating") {
  const dock = page.locator('[data-os-dock="true"]');
  await expect(dock).toHaveCSS(
    "border-top-left-radius",
    shape === "square" ? "0px" : /^(?!0px)/,
  );
  const box = await dock.evaluate((element) => {
    const { left, right, bottom } = element.getBoundingClientRect();
    return {
      left,
      rightGap: document.documentElement.clientWidth - right,
      bottomGap: window.innerHeight - bottom,
      hiddenWidth: element.scrollWidth - element.clientWidth,
    };
  });
  if (shape === "square") {
    expect(box).toMatchObject({ left: 0, rightGap: 0, bottomGap: 0 });
  } else {
    expect(box.left).toBeGreaterThan(0);
    expect(box.rightGap).toBeGreaterThan(0);
    expect(box.bottomGap).toBeGreaterThan(0);
    // A floating dock must show every app without scrolling.
    expect(box.hiddenWidth).toBeLessThanOrEqual(0);
  }
  await expectNoHorizontalOverflow(page);
}

test("the dock is a square full-width bar on phones and floats when it fits", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "phone-320", "sets its own viewports");
  await signIn(page);
  const links = page.locator('[data-os-dock="true"] a');
  await expect(links).toHaveCount(8);
  for (const [width, height, shape] of [
    [320, 568, "square"],
    [360, 640, "square"],
    [375, 667, "square"],
    [390, 844, "square"],
    [430, 932, "square"],
    [844, 390, "floating"],
    [768, 1024, "floating"],
    [820, 1180, "floating"],
    [1024, 768, "floating"],
    [1180, 820, "floating"],
    [1280, 800, "floating"],
    [1440, 900, "floating"],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expectDockShape(page, shape);
  }

  // Every app an owner can pin: too wide to float on a small tablet.
  await page.evaluate(() => {
    const apps =
      "tables|bills|menu|reports|profile|staff|stock|qrMenus|requests|subscription|settings";
    document.cookie = `pos_launcher_apps=navbar=${apps}; Path=/`;
  });
  await page.reload();
  await expect(links).toHaveCount(12);
  await page.setViewportSize({ width: 700, height: 900 });
  await expectDockShape(page, "square");
  await page.setViewportSize({ width: 768, height: 1024 });
  await expectDockShape(page, "floating");
});

test("all authenticated POS routes share the bottom OS dock with no left sidebar", async ({
  page,
}) => {
  // One test opens every POS route, and a cold dev server compiles each one.
  test.slow();
  await signIn(page);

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
