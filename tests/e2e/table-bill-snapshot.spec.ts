/*
 * E2E verification for the occupied table card: name, opener, bill total and a
 * counter that keeps running from the server-provided open duration. The spec
 * intercepts the tables/bills endpoints with fixtures that carry
 * `openDurationSeconds` and `openedByUserName`.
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

async function signInAndOpenTables(page: Page, locale: "en" | "tr") {
  const l = labels(locale);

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
        data: [OPEN_BILL],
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
}

for (const locale of ["en", "tr"] as const) {
  test(`${locale} table card shows opener, total and a running counter`, async ({
    page,
  }) => {
    await signInAndOpenTables(page, locale);

    const card = page.locator('[data-table-card="occupied"]');
    await expect(card.getByText("Ada Lovelace")).toBeVisible();
    await expect(card.getByText(/45[.,]00/)).toBeVisible();
    const counter = card.getByRole("timer");
    await expect(counter).toHaveText(/^01:30:\d\d$/);
    const first = await counter.textContent();
    await expect(counter).not.toHaveText(first!, { timeout: 3000 });
    await expectNoHorizontalOverflow(page);

    await card.getByRole("button", { name: /options|seçenekleri/ }).click();
    await expect(page.getByRole("dialog")).toContainText("Snapshot Table");
    await expectNoHorizontalOverflow(page);
  });
}
