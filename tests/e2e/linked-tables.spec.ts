/*
 * Linked tables against the mock backend: several tables share one bill, so
 * every member shows the same order and every device follows its changes.
 */
import { expect, test, type Page } from "@playwright/test";
import { floorDevice, floorTable, signInToFloor } from "./helpers";
import { expectNoHorizontalOverflow } from "./overflow";

const COPY = {
  en: { save: "Save", addTea: /^Add Turkish tea/, pay: "Payment" },
  tr: { save: "Kaydet", addTea: /^Turkish tea ekle/, pay: "Ödeme" },
} as const;

/** The order total: in the order bar on phones, in the side pane from md. */
const total = (page: Page, amount: string) =>
  page
    .getByText(new RegExp(amount.replace(".", "[.,]")))
    .filter({ visible: true })
    .first();

for (const locale of ["en", "tr"] as const)
  test(`${locale} two devices on two linked tables share one order`, async ({
    page,
    browser,
    request,
  }, testInfo) => {
    const copy = COPY[locale];
    const key = `linked-sync-${locale}-${testInfo.project.name}-${testInfo.retry}`;
    const device = await floorDevice(request, key);
    const bill = await device.order(1, 1);
    await device.link([1, 3], [bill]);

    const context = await browser.newContext({
      viewport: page.viewportSize(),
      baseURL: testInfo.project.use.baseURL,
    });
    const other = await context.newPage();
    await Promise.all([
      signInToFloor(page, locale, "waiter", key),
      signInToFloor(other, locale, "cashier", key),
    ]);
    await Promise.all([
      page.goto(`/${locale}/tables/${floorTable(key, 1)}/order`),
      other.goto(`/${locale}/tables/${floorTable(key, 3)}/order`),
    ]);
    await expect(total(page, "52.00")).toBeVisible();
    await expect(total(other, "52.00")).toBeVisible();

    // An order taken on the second table reaches the first, and back.
    await other.getByRole("button", { name: copy.addTea }).click();
    await other.getByRole("button", { name: copy.save, exact: true }).click();
    await expect(total(page, "104.00")).toBeVisible();
    await page.getByRole("button", { name: copy.addTea }).click();
    await page.getByRole("button", { name: copy.save, exact: true }).click();
    await expect(total(other, "156.00")).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await context.close();
  });
