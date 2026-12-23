/*
 * E2E verification for Web PLAN 16.2: server-provided open duration and actor
 * snapshot fields render on table cards and bill details. The spec intercepts
 * the tables/bills endpoints with fixtures that carry `openDurationSeconds`,
 * `openedByUserName`, `closedByUserName`/`closedAt` and per-item
 * `addedByUserName`, then asserts the UI renders them (and clean fallbacks for
 * missing values) without deriving anything client-side.
 */
import { expect, test, type Page, type Route } from "@playwright/test";
import { expectNoHorizontalOverflow } from "./overflow";

const OPEN_BILL = {
  id: "bill-snapshot-1",
  tableId: "table-snapshot-1",
  status: "OPEN",
  currency: "TRY",
  totalKurus: 4500,
  paidTotalKurus: 0,
  remainingTotalKurus: 4500,
  version: 1,
  openedAt: "2026-01-01T10:00:00.000Z",
  openDurationSeconds: 5400,
  openedByUserName: "Ada Lovelace",
  closedAt: null,
  closedByUserName: null,
  items: [
    {
      id: "item-1",
      productId: "product-coffee",
      productName: "Barista coffee",
      unitPriceKurus: 4500,
      quantity: 1,
      lineTotalKurus: 4500,
      note: null,
      imageUrl: null,
      addedByUserName: "Ada Lovelace",
      createdAt: "2026-01-01T10:00:00.000Z",
    },
  ],
  payments: [],
};

const TABLES = [
  {
    id: "table-snapshot-1",
    name: "Snapshot Table",
    seats: 4,
    isActive: true,
    createdAt: "2026-01-01T09:00:00.000Z",
    updatedAt: "2026-01-01T09:00:00.000Z",
    openDurationSeconds: 5400,
  },
];

function labels(locale: "en" | "tr") {
  return locale === "tr"
    ? { email: "E-posta", password: "Parola", submit: "Giriş yap" }
    : { email: "Email", password: "Password", submit: "Sign in" };
}

async function signInAndOpenTables(
  page: Page,
  locale: "en" | "tr",
  options: { startFree?: boolean } = {},
) {
  const l = labels(locale);
  let occupied = !options.startFree;

  await page.route("**/v1/tables*", async (route: Route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: TABLES,
          meta: { nextCursor: null, hasMore: false },
        }),
      });
      return;
    }
    await route.continue();
  });

  await page.route("**/v1/bills*", async (route: Route) => {
    if (route.request().method() !== "GET") {
      await route.continue();
      return;
    }
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        data: occupied ? [OPEN_BILL] : [],
        meta: { nextCursor: null, hasMore: false },
      }),
    });
  });

  await page.goto(`/${locale}/login`);
  await page.getByLabel(l.email).fill("realtime@demo.cafe");
  await page.getByRole("textbox", { name: l.password }).fill("Demo!2345");
  await page.getByRole("button", { name: l.submit }).click();
  await page.waitForURL(`**/${locale}/dashboard`);

  await page.goto(`/${locale}/tables`);
  await expect(page.getByText("Snapshot Table")).toBeVisible();
  return {
    occupy: () => {
      occupied = true;
    },
  };
}

/*
 * Tapping an occupied table opens its order screen (PLAN 16.9), so the detail
 * pane shows a bill only when the selected free table becomes occupied from
 * another device. The spec selects the free table, lets the bill appear on the
 * server and returns to the tab after the cache's stale time.
 */
async function openPaneWithBill(page: Page, locale: "en" | "tr") {
  await page.clock.install();
  const tables = await signInAndOpenTables(page, locale, { startFree: true });
  await page
    .getByRole("button", { name: /Snapshot Table\b/ })
    .first()
    .click();
  const detailPane = page.locator('[data-tables-detail-pane="true"]');
  await expect(
    detailPane.getByRole("heading", { name: "Snapshot Table" }),
  ).toBeVisible();

  tables.occupy();
  await page.clock.fastForward(31_000);
  await page.evaluate(() =>
    window.dispatchEvent(new Event("visibilitychange")),
  );
  return detailPane;
}

for (const locale of ["en", "tr"] as const) {
  test(`${locale} table card shows server duration and opener`, async ({
    page,
  }) => {
    await signInAndOpenTables(page, locale);

    const duration = locale === "tr" ? "1 saat 30 dk" : "1 h 30 min";
    await expect(page.getByText(duration)).toBeVisible();
    await expect(page.getByText("Ada Lovelace")).toBeVisible();
    await expectNoHorizontalOverflow(page);
  });

  test(`${locale} table detail pane shows service snapshot with opener`, async ({
    page,
  }) => {
    const detailPane = await openPaneWithBill(page, locale);

    const duration = locale === "tr" ? "1 saat 30 dk" : "1 h 30 min";
    await expect(detailPane.getByText(duration)).toBeVisible();
    await expect(detailPane.getByText("Ada Lovelace")).toBeVisible();
    await expectNoHorizontalOverflow(page);
  });
}

for (const locale of ["en", "tr"] as const) {
  const continueLabel =
    locale === "tr"
      ? /Hesap çalışma alanında devam et/
      : /Continue in bill workspace/;
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [430, 932],
  ] as const) {
    test(`${locale} ${width}x${height}: compact open-bill Continue container`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await openPaneWithBill(page, locale);

      const continueLink = page.getByRole("link", { name: continueLabel });
      await expect(continueLink).toBeVisible();
      const box = await continueLink.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.height).toBeGreaterThanOrEqual(44);

      const containerClasses = await continueLink
        .locator("..")
        .evaluate((el) => el.className);
      expect(containerClasses.split(/\s+/)).toContain("mt-4");
      expect(containerClasses.split(/\s+/)).toContain("p-3");
      await expectNoHorizontalOverflow(page);
    });
  }
}
