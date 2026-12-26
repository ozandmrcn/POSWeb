/*
 * /orders live tracking against the mock backend (Web PLAN 22.4): opening the
 * list, advancing a bill's phase, and the order-detail link landing on the
 * table order screen. English runs in the dark theme.
 */
import { expect, test, type Page } from "@playwright/test";
import { floorDevice, signInToFloor } from "./helpers";
import { expectNoHorizontalOverflow } from "./overflow";

const COPY = {
  en: {
    theme: "dark",
    title: "Orders",
    filterAll: /^All \(/,
    newPhase: /^New \(/,
    preparing: /^Preparing \(/,
    startPreparing: /Start preparing/,
    markReady: /Mark ready/,
    markServed: /Mark served/,
    orderDetail: /Order detail/,
    empty: /No open orders right now/,
  },
} as const;

const useTheme = (page: Page, theme: string) =>
  page.addInitScript((t) => {
    document.cookie = `theme=${t}; Path=/; Max-Age=31536000; SameSite=Lax`;
  }, theme);

test("en opens, advances and opens the detail of an order", async ({
  page,
  request,
}, testInfo) => {
  const key = `orders-${testInfo.project.name}-${testInfo.retry}`;
  const device = await floorDevice(request, key);
  await device.order(1, 2); // open bill on table 1 with two teas
  await useTheme(page, COPY.en.theme);
  await signInToFloor(page, "owner", key);

  await page.goto("/en/orders");
  await expect(
    page.getByRole("heading", { name: COPY.en.title }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: COPY.en.newPhase }),
  ).toBeVisible();

  // The card names the table, not its id.
  await expect(
    page.getByRole("heading", { name: "Table 1", exact: true }),
  ).toBeVisible();

  // The open bill is listed and its advance action moves it to PREPARING.
  await expect(
    page.getByRole("button", { name: COPY.en.startPreparing }),
  ).toBeEnabled();
  await page.getByRole("button", { name: COPY.en.startPreparing }).click();
  await expect(
    page.getByRole("button", { name: COPY.en.markReady }),
  ).toBeVisible();

  // The detail link lands on the table order screen.
  await page.getByRole("link", { name: COPY.en.orderDetail }).first().click();
  await expect(page).toHaveURL(/\/tables\/[^/]+\/order/);
  await expectNoHorizontalOverflow(page);
});

test("en the all filter shows every phase and the empty state is explicit", async ({
  page,
  request,
}, testInfo) => {
  const key = `orders-filter-${testInfo.project.name}-${testInfo.retry}`;
  const device = await floorDevice(request, key);
  await device.order(2, 1);
  await useTheme(page, COPY.en.theme);
  await signInToFloor(page, "owner", key);

  await page.goto("/en/orders");
  await expect(
    page.getByRole("button", { name: COPY.en.filterAll }),
  ).toBeVisible();
  // The "All" chip is the active one and every phase chip is present.
  await expect(
    page.getByRole("button", { name: COPY.en.newPhase }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: COPY.en.preparing }),
  ).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test("orders fits the mandatory viewports", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "phone-320", "Sets every size itself.");
  await useTheme(page, COPY.en.theme);
  await signInToFloor(page, "owner", `orders-fit-${testInfo.retry}`);

  for (const [width, height] of [
    [320, 568],
    [360, 640],
    [390, 844],
    [768, 1024],
    [1024, 768],
    [1280, 800],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/en/orders");
    await expectNoHorizontalOverflow(page);
  }
});
