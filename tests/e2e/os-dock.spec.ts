/*
 * Verifies that every authenticated POS route shares the unified bottom OS dock
 * across all viewports (320px phones up to desktop) without a left sidebar and
 * without horizontal overflow, and that the dock is a square edge-to-edge bar on
 * phones and wherever its apps do not fit.
 */
import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./helpers";
import { expectNoHorizontalOverflow } from "./overflow";

const APP_ROUTES = [
  "/dashboard",
  "/tables",
  "/menu",
  "/analytics",
  "/staff",
  "/profile",
  "/subscription",
  "/signed-in",
] as const;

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
  await page.goto("/tr/dashboard");
  const links = page.locator('[data-os-dock="true"] a');
  await expect(links).toHaveCount(7);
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
      "tables|menu|reports|profile|staff|stock|qrMenus|requests|subscription|settings";
    document.cookie = `pos_launcher_apps=navbar=${apps}; Path=/`;
  });
  await page.reload();
  await expect(links).toHaveCount(11);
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

    // Home plus the six default navbar apps an OWNER sees. The dev server
    // adds a notification test link that production builds do not have.
    const links = dock.locator('a:not([href*="notification-test"])');
    await expect(links).toHaveCount(7);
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

test("only the workspace scrolls: the document never grows past the dock", async ({
  page,
}) => {
  await signIn(page);
  await page.route(/\/v1\/profile-avatars/, (route) =>
    route.fulfill({ json: { data: [] } }),
  );
  await page.route(/\/v1\/owner\/profile(\?|$)/, (route) =>
    route.fulfill({
      json: {
        userId: "user-e2e",
        displayName: "Demo Owner",
        avatarUrl: null,
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    }),
  );
  await page.goto("/tr/profile");
  // The visually hidden file input is absolutely positioned; without a
  // positioned scroll container it stretched the document below the dock.
  await expect(page.locator("#avatar-upload")).toBeAttached();

  // Extra height makes the check independent of how long the page is.
  const metrics = await page.locator("#main-content").evaluate((main) => {
    const input = document.getElementById("avatar-upload")!;
    const spacer = document.createElement("div");
    spacer.style.height = "2000px";
    input.parentElement!.before(spacer);
    const root = document.documentElement;
    return {
      documentOverflow: root.scrollHeight - root.clientHeight,
      workspaceOverflow: main.scrollHeight - main.clientHeight,
    };
  });
  expect(metrics.workspaceOverflow).toBeGreaterThan(0);
  expect(metrics.documentOverflow).toBeLessThanOrEqual(0);
});

test("the page stays visible and clickable beside the floating dock", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name === "phone-320", "the phone bar is square");
  await signIn(page);
  await page.goto("/tr/settings");
  await expect(page.locator("[data-local-settings]")).toBeVisible();

  const metrics = await page.locator("#main-content").evaluate((main) => {
    // A tall block at the top fills the screen and makes the page scroll.
    const lastItem = main.lastElementChild!;
    const block = document.createElement("div");
    block.style.height = "2000px";
    main.prepend(block);
    const dock = document
      .querySelector('[data-os-dock="true"]')!
      .getBoundingClientRect();
    const middle = dock.top + dock.height / 2;
    const hits = [dock.left - 6, dock.right + 6].map(
      (x) => document.elementFromPoint(x, middle) === block,
    );
    main.scrollTop = main.scrollHeight;
    return {
      hits,
      workspaceGap: window.innerHeight - main.getBoundingClientRect().bottom,
      lastItemClearance: dock.top - lastItem.getBoundingClientRect().bottom,
    };
  });
  // No strip behind the dock: the page itself is on both sides of it.
  expect(metrics.hits).toEqual([true, true]);
  expect(metrics.workspaceGap).toBe(0);
  // At the end of the page nothing is left under the dock.
  expect(metrics.lastItemClearance).toBeGreaterThanOrEqual(0);
});
