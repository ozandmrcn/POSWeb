/*
 * E2E verification for the Tables workspace sticky detail pane (Web PLAN 5.1a).
 * Verifies reverse-sticky behavior (< lg) above the OS dock without obscuring
 * the last table card at full-bottom scroll, top-sticky behavior (lg+) during
 * table list scroll, and zero horizontal overflow in both locales across the
 * required viewports (320x568, 390x844, 768x1024, 1024x768, 1280x800).
 */
import { expect, test, type Page } from "@playwright/test";
import { expectNoHorizontalOverflow } from "./overflow";

const MOCK_TABLES = Array.from({ length: 24 }, (_, index) => ({
  id: `table-sticky-${index + 1}`,
  name: `Table ${index + 1}`,
  seats: (index % 4) + 2,
  isActive: true,
  createdAt: "2026-01-01T09:00:00.000Z",
  updatedAt: "2026-01-01T09:00:00.000Z",
}));

async function signInAndOpenTables(page: Page, locale: "en" | "tr") {
  await page.route("**/v1/tables*", async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: MOCK_TABLES,
          meta: { nextCursor: null, hasMore: false },
        }),
      });
      return;
    }
    await route.continue();
  });

  await page.goto(`/${locale}/login`);
  const emailLabel = locale === "tr" ? "E-posta" : "Email";
  const passwordLabel = locale === "tr" ? "Parola" : "Password";
  const submitLabel = locale === "tr" ? "Giriş yap" : "Sign in";

  await page.getByLabel(emailLabel).fill("realtime@demo.cafe");
  await page.getByRole("textbox", { name: passwordLabel }).fill("Demo!2345");
  await page.getByRole("button", { name: submitLabel }).click();
  await page.waitForURL(`**/${locale}/signed-in`);

  await page.goto(`/${locale}/tables`);
  await expect(page.getByText("Table 24")).toBeVisible();
}

async function verifyStickyBehavior(page: Page, locale: "en" | "tr") {
  await signInAndOpenTables(page, locale);

  // Select the first table so the detail pane renders its active controls.
  await page
    .getByRole("button", { name: /Table 1\b/ })
    .first()
    .click();
  const detailPane = page.locator('[data-tables-detail-pane="true"]');
  await expect(detailPane).toBeVisible();
  await expect(
    detailPane.getByRole("heading", { name: "Table 1" }),
  ).toBeVisible();

  await expectNoHorizontalOverflow(page);

  const scrollContainer = page.locator(".pos-os-scrollbar");
  const dock = page.locator('[data-os-dock="true"]');
  const viewportWidth = page.viewportSize()!.width;

  const scrollMetrics = await scrollContainer.evaluate((el) => ({
    scrollHeight: el.scrollHeight,
    clientHeight: el.clientHeight,
  }));
  expect(scrollMetrics.scrollHeight).toBeGreaterThan(
    scrollMetrics.clientHeight + 100,
  );

  if (viewportWidth < 1024) {
    // At top scroll: detail pane sticks to bottom of scroll container above dock.
    const topDetailBox = await detailPane.boundingBox();
    const scrollBox = await scrollContainer.boundingBox();
    const dockBox = await dock.boundingBox();
    expect(topDetailBox).not.toBeNull();
    expect(scrollBox).not.toBeNull();
    expect(dockBox).not.toBeNull();
    const topDetailBottom = topDetailBox!.y + topDetailBox!.height;
    const scrollBottom = scrollBox!.y + scrollBox!.height;
    expect(topDetailBottom).toBeLessThanOrEqual(dockBox!.y + 1);
    expect(Math.abs(scrollBottom - topDetailBottom)).toBeLessThanOrEqual(2);

    // At mid scroll: detail pane stays pinned at bottom above dock.
    await scrollContainer.evaluate((el) => {
      el.scrollTop = Math.floor((el.scrollHeight - el.clientHeight) / 2);
    });
    const midDetailBox = await detailPane.boundingBox();
    expect(midDetailBox).not.toBeNull();
    const midDetailBottom = midDetailBox!.y + midDetailBox!.height;
    expect(midDetailBottom).toBeLessThanOrEqual(dockBox!.y + 1);
    expect(midDetailBox!.y).toBeGreaterThanOrEqual(0);

    // At full bottom scroll: detail pane settles below the last table card.
    await scrollContainer.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    const bottomDetailBox = await detailPane.boundingBox();
    const lastCardBox = await page
      .locator("section article")
      .last()
      .boundingBox();
    expect(bottomDetailBox).not.toBeNull();
    expect(lastCardBox).not.toBeNull();
    const lastCardBottom = lastCardBox!.y + lastCardBox!.height;
    const bottomDetailBottom = bottomDetailBox!.y + bottomDetailBox!.height;
    expect(lastCardBottom).toBeLessThanOrEqual(bottomDetailBox!.y + 1);
    expect(bottomDetailBottom).toBeLessThanOrEqual(dockBox!.y + 1);
  } else {
    // Multi-column (lg+): detail pane stays pinned near the top while scrolling.
    await scrollContainer.evaluate((el) => {
      el.scrollTop = Math.min(500, el.scrollHeight - el.clientHeight);
    });
    const scrollBox = await scrollContainer.boundingBox();
    const stickyDetailBox = await detailPane.boundingBox();
    expect(scrollBox).not.toBeNull();
    expect(stickyDetailBox).not.toBeNull();
    expect(stickyDetailBox!.y).toBeGreaterThanOrEqual(scrollBox!.y);
    expect(stickyDetailBox!.y).toBeLessThanOrEqual(scrollBox!.y + 32);

    const openBillButton = detailPane.getByRole("button", {
      name: locale === "tr" ? "Yeni hesap aç" : "Open new bill",
    });
    await expect(openBillButton).toBeVisible();
  }

  await expectNoHorizontalOverflow(page);
}

for (const locale of ["en", "tr"] as const) {
  test(`${locale} tables detail pane sticky behavior matches viewport`, async ({
    page,
  }) => {
    await verifyStickyBehavior(page, locale);
  });

  test(`${locale} tables detail pane reverse-sticky at 390x844 phone`, async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== "phone-320",
      "390x844 phone check runs once under the phone project",
    );
    await page.setViewportSize({ width: 390, height: 844 });
    await verifyStickyBehavior(page, locale);
  });
}
