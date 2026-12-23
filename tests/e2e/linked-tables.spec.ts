/*
 * Linked tables against the mock backend: several tables share one bill, so
 * every member shows the same order and every device follows its changes.
 */
import { expect, test, type Page } from "@playwright/test";
import { floorDevice, floorTable, signInToFloor } from "./helpers";
import { expectNoHorizontalOverflow } from "./overflow";

const COPY = {
  en: {
    save: "Save",
    addTea: /^Add Turkish tea/,
    options: (name: string) => `${name} options`,
    actions: "Table actions",
    merge: "Merge tables",
    separate: "Separate tables",
    card: "Card",
    payClose: "Pay & close",
    free: (name: string) => `${name}, Free`,
    occupied: "Occupied",
  },
  tr: {
    save: "Kaydet",
    addTea: /^Turkish tea ekle/,
    options: (name: string) => `${name} seçenekleri`,
    actions: "Masa işlemleri",
    merge: "Masaları birleştir",
    separate: "Masaları ayır",
    card: "Kredi kartı",
    payClose: "Öde ve kapat",
    free: (name: string) => `${name}, Boş`,
    occupied: "Dolu",
  },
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

for (const locale of ["en", "tr"] as const)
  test(`${locale} merges on the floor, pays from the second table and frees all`, async ({
    page,
    request,
  }, testInfo) => {
    const copy = COPY[locale];
    const key = `linked-pay-${locale}-${testInfo.project.name}-${testInfo.retry}`;
    const device = await floorDevice(request, key);
    await device.order(1, 1);
    await device.order(3, 1);
    await signInToFloor(page, locale, "cashier", key);
    await page.goto(`/${locale}/tables`);
    await page.getByRole("button", { name: copy.options("Table 1") }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: copy.merge }).click();
    await dialog.getByRole("checkbox", { name: /^Table 20/ }).check();
    await dialog.getByRole("checkbox", { name: /^Terrace corner 4/ }).check();
    await expect(dialog.locator("[data-merge-summary]")).toContainText(
      /Table 1 \(.*52[.,]00.*Table 20 \(.*52[.,]00/,
    );
    await expectNoHorizontalOverflow(page);
    await dialog.getByRole("button", { name: copy.merge }).click();
    await expect(dialog).toHaveCount(0);

    const group = page.locator("[data-table-group]");
    await expect(group).toContainText("Table 1 + Table 20 + Terrace corner 4");
    await expect(group.getByText(/104[.,]00/)).toHaveCount(1);
    await expectNoHorizontalOverflow(page);
    expect(
      await group.locator("button").evaluateAll(
        (buttons) =>
          buttons.filter((button) => {
            const box = button.getBoundingClientRect();
            return box.width < 44 || box.height < 44;
          }).length,
      ),
    ).toBe(0);
    await group.getByRole("button", { name: /^Table 20,/ }).click();
    await page.waitForURL(`**/tables/${floorTable(key, 3)}/order`);
    await expect(
      page.getByRole("heading", { level: 1, name: /Table 1 \+ Table 20/ }),
    ).toBeVisible();
    await expect(total(page, "104.00")).toBeVisible();
    // The whole name is one tap away, also where the title is cut.
    // The router keeps the floor mounted and hidden behind this screen.
    const names = page.locator("[data-order-entry] [data-linked-names]");
    await names.click();
    expect(
      await names
        .locator("span")
        .evaluate((name) => name.scrollWidth <= name.clientWidth),
    ).toBe(true);

    await page.goto(`/${locale}/tables/${floorTable(key, 3)}/pay`);
    const screen = page.locator('[data-payment-workspace="page"]');
    await expect(
      screen.getByRole("heading", { name: /Table 1 \+ Table 20/ }),
    ).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await screen.getByRole("button", { name: copy.card, exact: true }).click();
    await screen
      .getByRole("button", { name: copy.payClose, exact: true })
      .click();
    // Closing the shared bill separates the tables without another step.
    await page.waitForURL(`**/${locale}/tables`);
    for (const name of ["Table 1", "Table 20", "Terrace corner 4"])
      await expect(
        page.getByRole("button", { name: copy.free(name) }),
      ).toBeVisible();
    await expect(group).toHaveCount(0);
  });

for (const [from, kept, other] of [
  [1, /^Table 1, .*104[.,]00/, /^Table 20, .*104[.,]00/],
  [3, /^Table 20, .*156[.,]00/, /^Table 1, .*52[.,]00/],
] as const)
  test(`separating from table ${from} returns every bill`, async ({
    page,
    request,
  }, testInfo) => {
    const copy = COPY.tr;
    const key = `linked-split-${from}-${testInfo.project.name}-${testInfo.retry}`;
    const device = await floorDevice(request, key);
    const bills = [await device.order(1, 1), await device.order(3, 2)];
    const { bill } = await device.link([1, 3], bills);
    await device.addTea(bill.id);

    await signInToFloor(page, "tr", "waiter", key);
    await page.goto(`/tr/tables/${floorTable(key, from)}/order`);
    await page.getByRole("button", { name: copy.actions }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: copy.separate }).click();
    await expect(dialog.getByRole("listitem")).toHaveCount(2);
    await expectNoHorizontalOverflow(page);
    await dialog.getByRole("button", { name: copy.separate }).click();
    await expect(dialog).toHaveCount(0);

    await page.goto("/tr/tables");
    await expect(page.getByRole("button", { name: kept })).toBeVisible();
    await expect(page.getByRole("button", { name: other })).toBeVisible();
    await expect(page.locator("[data-table-group]")).toHaveCount(0);
  });

test("a payment that no longer fits blocks separating", async ({
  page,
  request,
}, testInfo) => {
  const key = `linked-refused-${testInfo.project.name}-${testInfo.retry}`;
  const device = await floorDevice(request, key);
  const bills = [await device.order(1, 1), await device.order(3, 1)];
  const { bill } = await device.link([1, 3], bills);
  await device.pay(bill.id, 10000);
  await signInToFloor(page, "en", "cashier", key);
  await page.goto("/en/tables");
  await page.getByRole("button", { name: /Table 20 options/ }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Separate tables" }).click();
  await expect(dialog.getByText(/More was paid than Table 1/)).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: "Separate tables" }),
  ).toBeDisabled();
});

test("a merge with an outdated bill is refused, then works", async ({
  page,
  request,
}, testInfo) => {
  const key = `linked-stale-${testInfo.project.name}-${testInfo.retry}`;
  const device = await floorDevice(request, key);
  const bill = await device.order(2, 1);
  // Without live updates this screen keeps the old version.
  await page.route("**/socket.io/**", (route) => route.abort());
  await signInToFloor(page, "en", "waiter", key);
  await page.goto("/en/tables");
  await page.getByRole("button", { name: "Table 1 options" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Merge tables" }).click();
  await dialog.getByRole("checkbox", { name: /^Table 2 / }).check();
  await device.addTea(bill.id);
  await dialog.getByRole("button", { name: "Merge tables" }).click();
  await expect(dialog.getByText(/changed on another device/)).toBeVisible();
  await expect(dialog.locator("[data-merge-summary]")).toContainText("104.00");
  await dialog.getByRole("button", { name: "Merge tables" }).click();
  await expect(page.locator("[data-table-group]")).toContainText("104.00");
});

test("a waiter without the permission gets an explanation", async ({
  page,
}, testInfo) => {
  const key = `linked-denied-${testInfo.project.name}-${testInfo.retry}`;
  await signInToFloor(page, "en", "nolink", key);
  await page.goto("/en/tables");
  await page.getByRole("button", { name: "Table 1 options" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Merge tables" }).click();
  await dialog
    .getByRole("checkbox", { name: /^Table 2/ })
    .first()
    .check();
  await dialog.getByRole("button", { name: "Merge tables" }).click();
  await expect(dialog.getByText(/not allowed to merge/)).toBeVisible();
  await expect(page.locator("[data-table-group]")).toHaveCount(0);
});

test("a group covers one floor cell per linked table", async ({
  page,
  request,
}, testInfo) => {
  const key = `linked-size-${testInfo.project.name}-${testInfo.retry}`;
  const device = await floorDevice(request, key);
  const bill = await device.order(1, 1);
  await device.link([1, 3], [bill]);
  await signInToFloor(page, "en", "cashier", key);
  await page.goto("/en/tables");
  const group = page.locator("[data-table-group]");
  const single = page.locator("[data-table-card]");
  await expect(single).toHaveCount(2);
  const [frame, first, second] = [
    (await group.boundingBox())!,
    (await single.nth(0).boundingBox())!,
    (await single.nth(1).boundingBox())!,
  ];
  // Two tables wide including the gap, and no taller than a table row.
  const gap = page.viewportSize()!.width >= 640 ? 12 : 8;
  expect(Math.abs(frame.width - (2 * first.width + gap))).toBeLessThan(1.5);
  expect(Math.abs(frame.height - first.height)).toBeLessThan(1.5);
  // From three columns on, the next table shares the row with the group.
  if (page.viewportSize()!.width >= 640)
    expect(Math.abs(first.y - frame.y)).toBeLessThan(1);
  else expect(Math.abs(first.y - second.y)).toBeLessThan(1);
});
