/*
 * Sales without a table, started from the floor map, and discounts on the
 * payment screen. Every test has its own cafe (see helpers.ts).
 */
import { expect, test } from "@playwright/test";
import { floorDevice, signInToFloor } from "./helpers";
import { expectNoHorizontalOverflow } from "./overflow";

const COPY = {
  en: {
    start: "Counter sale",
    name: "Counter",
    addTea: /^Add Turkish tea/,
    save: "Save",
    pay: "Pay",
    addDiscount: "Add discount",
    value: "Percent (%)",
    reason: "Reason",
    apply: "Apply discount",
    remove: /^Remove discount/,
    cash: "Cash",
    payClose: "Pay & close",
    actions: "Table actions",
    back: "Back to tables",
  },
  tr: {
    start: "Kasa satışı",
    name: "Kasa",
    addTea: /^Turkish tea ekle/,
    save: "Kaydet",
    pay: "Öde",
    addDiscount: "İndirim ekle",
    value: "Yüzde (%)",
    reason: "Neden",
    apply: "İndirimi uygula",
    remove: /^İndirimi kaldır/,
    cash: "Nakit",
    payClose: "Öde ve kapat",
    actions: "Masa işlemleri",
    back: "Masalara dön",
  },
} as const;

for (const locale of ["en", "tr"] as const)
  test(`${locale} counter sale: first card on the floor, discount, pay and close`, async ({
    page,
    request,
  }, testInfo) => {
    const copy = COPY[locale];
    const key = `sale-${locale}-${testInfo.project.name}-${testInfo.retry}`;
    // An occupied table, so the sale has something to be in front of.
    await (await floorDevice(request, key)).order(1, 1);
    await signInToFloor(page, "cashier", key);
    await page.goto(`/${locale}/tables`);
    const cards = page.locator("[data-table-card]");
    await expect(cards).toHaveCount(4);

    // Looking at a new sale creates nothing.
    await page.getByRole("button", { name: copy.start }).click();
    await page.waitForURL("**/tables/new-counter/order");
    await page.getByRole("button", { name: copy.back }).click();
    await expect(cards).toHaveCount(4);

    await page.getByRole("button", { name: copy.start }).click();
    await page.getByRole("button", { name: copy.addTea }).click();
    await page.getByRole("button", { name: copy.save, exact: true }).click();
    await page.waitForURL("**/tables/sale-*/order");
    await expect(page.getByRole("heading", { name: copy.name })).toBeVisible();
    await expectNoHorizontalOverflow(page);

    await page.getByRole("button", { name: copy.back }).click();
    await expect(cards).toHaveCount(5);
    await expect(cards.first()).toContainText(copy.name);
    await expect(cards.first()).toContainText(/52[.,]00/);
    // The same size and row as a table next to it.
    const [sale, table] = await Promise.all([
      cards.nth(0).boundingBox(),
      cards.nth(1).boundingBox(),
    ]);
    expect(sale!.y).toBeCloseTo(table!.y, 0);
    expect(sale!.height).toBeCloseTo(table!.height, 0);
    await expectNoHorizontalOverflow(page);
    await testInfo.attach("floor", { body: await page.screenshot() });

    await cards.first().getByRole("button").first().click();
    await page.getByRole("button", { name: copy.actions }).click();
    await page.locator('[data-table-action="pay"]').click();
    const payment = page.locator('[data-payment-workspace="dialog"]');
    await expect(payment).toBeVisible();

    const discounts = payment.locator("[data-bill-discount]");
    const addDiscount = async () => {
      await payment.getByRole("button", { name: copy.addDiscount }).click();
      const form = page.getByRole("dialog", { name: copy.addDiscount });
      await form.getByLabel(copy.value).fill("10");
      await form.getByLabel(copy.reason).fill("Loyalty");
      await expectNoHorizontalOverflow(page);
      await testInfo.attach("discount", { body: await page.screenshot() });
      await form.getByRole("button", { name: copy.apply }).click();
      await expect(form).toHaveCount(0);
      await expect(discounts).toContainText("Loyalty");
    };
    await addDiscount();
    await expect(payment.locator("[data-to-pay]")).toContainText(/46[.,]80/);
    await payment.getByRole("button", { name: copy.remove }).click();
    await expect(discounts).toHaveCount(0);
    await expect(payment.locator("[data-to-pay]")).toContainText(/52[.,]00/);
    await addDiscount();
    await testInfo.attach("payment", { body: await page.screenshot() });

    await payment.getByRole("button", { name: copy.cash }).click();
    await expect(
      payment.getByRole("button", { name: copy.addDiscount }),
    ).toBeDisabled();
    await payment.getByRole("button", { name: copy.payClose }).click();
    await page.waitForURL(`**/${locale}/tables`);
    await expect(cards).toHaveCount(4);
  });

test("the device setting hides the discount tools", async ({
  page,
  request,
  context,
  baseURL,
}, testInfo) => {
  const key = `nodisc-${testInfo.project.name}-${testInfo.retry}`;
  await (await floorDevice(request, key)).order(1, 1);
  await context.addCookies([
    { name: "pos_launcher_apps", value: "discounts=0", url: baseURL! },
  ]);
  await signInToFloor(page, "cashier", key);
  await page.goto(`/tr/tables/${key}-t1/pay`);
  await expect(page.getByRole("button", { name: "Nakit" })).toBeVisible();
  await expect(page.getByRole("button", { name: "İndirim ekle" })).toHaveCount(
    0,
  );
});

test("the bills page is gone and nothing links to it", async ({
  page,
}, testInfo) => {
  const key = `nobills-${testInfo.project.name}-${testInfo.retry}`;
  await signInToFloor(page, "cashier", key);
  for (const route of ["dashboard", "staff-workspace", "tables"]) {
    await page.goto(`/tr/${route}`);
    await expect(page.locator('[data-os-dock="true"]')).toBeVisible();
    await expect(page.locator('a[href$="/bills"]')).toHaveCount(0);
  }
});
