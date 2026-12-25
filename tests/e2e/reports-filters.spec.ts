/*
 * Reports history filters (Web PLAN 25.3): the screen passes sort, dateField,
 * from/to, actor, payment method, bill type and table to GET /v1/bills and the
 * mock applies them, so the list changes. The mock also pages the bills
 * endpoint at 20 rows, so "Load more" appends the next page below the
 * current list. Written, not run (owner test session).
 */
import { expect, test, type Page } from "@playwright/test";
import { signIn } from "./helpers";

const paramsOf = (request: { url(): string }) =>
  new URL(request.url()).searchParams;

async function openReports(page: Page) {
  await signIn(page);
  await page.goto("/en/reports");
  await expect(
    page.getByRole("heading", { name: "Reports history", exact: true }),
  ).toBeVisible();
  await expect(page.locator("article").first()).toBeVisible();
}

test("en sort and date field reach the backend", async ({ page }) => {
  await openReports(page);
  const initial = await page.locator("article").count();
  expect(initial).toBeGreaterThan(0);

  const oldest = page.waitForRequest(
    (request) => paramsOf(request).get("sort") === "oldest",
  );
  await page
    .getByRole("group", { name: "Sort" })
    .getByRole("button", { name: "Oldest first" })
    .click();
  await oldest;

  const closedField = page.waitForRequest(
    (request) => paramsOf(request).get("dateField") === "closedAt",
  );
  await page
    .getByRole("group", { name: "Date field" })
    .getByRole("button", { name: "Closed" })
    .click();
  await closedField;

  await expect(page.locator("article")).toHaveCount(initial);
});

test("en payment, type, table and actor filters narrow the list", async ({
  page,
}) => {
  await openReports(page);

  const card = page.waitForRequest(
    (request) => paramsOf(request).get("paymentMethod") === "CARD",
  );
  await page.getByRole("button", { name: "All payment methods" }).click();
  await page.getByRole("option", { name: "Card" }).click();
  await card;
  await expect(
    page.locator("article").filter({ hasText: "Table: Table 1" }),
  ).toHaveCount(0);
  await expect(
    page.locator("article").filter({ hasText: "Table: Table 2" }).first(),
  ).toBeVisible();

  const takeaway = page.waitForRequest(
    (request) => paramsOf(request).get("billType") === "TAKEAWAY",
  );
  await page.getByRole("button", { name: "All types" }).click();
  await page.getByRole("option", { name: "Takeaway" }).click();
  await takeaway;

  const tableTwo = page.waitForRequest(
    (request) => paramsOf(request).get("tableId") === "table-2",
  );
  await page.getByRole("button", { name: "All tables" }).click();
  await page.getByRole("option", { name: "Table 2" }).click();
  await tableTwo;

  const articles = page.locator("article");
  expect(await articles.count()).toBeGreaterThan(0);
  for (let index = 0; index < (await articles.count()); index += 1) {
    await expect(articles.nth(index)).toContainText("Table: Table 2");
  }

  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(
    page.locator("article").filter({ hasText: "Table: Table 1" }).first(),
  ).toBeVisible();

  const owner = page.waitForRequest(
    (request) => paramsOf(request).get("actorUserId") === "u-1",
  );
  await page.getByLabel("Actor").fill("u-1");
  await owner;
  await expect(page.locator("article").first()).toBeVisible();

  const stranger = page.waitForRequest(
    (request) => paramsOf(request).get("actorUserId") === "nobody",
  );
  await page.getByLabel("Actor").fill("nobody");
  await stranger;
  await expect(page.getByText("No closed bills here")).toBeVisible();
});

test("en from/to range narrows the list", async ({ page }) => {
  await openReports(page);

  const range = page.waitForRequest(
    (request) =>
      paramsOf(request).get("from") === "2026-06-01" &&
      paramsOf(request).get("to") === "2026-06-30",
  );
  await page.getByLabel("From").fill("2026-06-01");
  await page.getByLabel("To").fill("2026-06-30");
  await range;
  await expect(page.getByText("No closed bills here")).toBeVisible();

  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.locator("article").first()).toBeVisible();
});

test("en load more appends the next page below the current bills", async ({
  page,
}) => {
  await openReports(page);

  // The mock pages at 20 and seeds 32 closed bills (2 seeded + 30 paged),
  // so the first page is full and a second page exists.
  await expect(page.locator("article")).toHaveCount(20);
  const firstBefore = await page.locator("article").first().innerText();

  await page.getByRole("button", { name: "Load more" }).click();

  await expect(page.locator("article").first().innerText()).resolves.toBe(
    firstBefore,
  );
  await expect(page.locator("article").count()).toBeGreaterThan(20);
  await expect(page.getByRole("button", { name: "Load more" })).toHaveCount(0);
});
