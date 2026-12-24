/*
 * Table order screen against the mock backend: a free table gets its bill only
 * on Save, a saved order can be increased, decreased and emptied, and the
 * screen fits every project viewport in both locales. Each test uses its own
 * table id because the projects share one mock backend.
 */
import { expect, test, type Page } from "@playwright/test";
import { expectNoHorizontalOverflow } from "./overflow";

const COPY = {
  en: {
    email: "Email",
    password: "Password",
    submit: "Sign in",
    save: "Save",
    saved: "Order saved.",
    showOrder: "Show the order",
    search: "Search products",
    addTea: /^Add Turkish tea/,
    addSalep: /^Add Salep/,
    less: "One less Turkish tea",
    remove: "Remove Salep",
    desserts: "Desserts",
    newOrder: "New order",
    back: "Back to tables",
    leave: "Leave without saving",
    freeTable: "Table 2, Free",
  },
  tr: {
    email: "E-posta",
    password: "Parola",
    submit: "Giriş yap",
    save: "Kaydet",
    saved: "Sipariş kaydedildi.",
    showOrder: "Siparişi göster",
    search: "Ürün ara",
    addTea: /^Turkish tea ekle/,
    addSalep: /^Salep ekle/,
    less: "Turkish tea azalt",
    remove: "Salep sil",
    desserts: "Desserts",
    newOrder: "Yeni sipariş",
    back: "Masalara dön",
    leave: "Kaydetmeden çık",
    freeTable: "Table 2, Boş",
  },
} as const;

type Locale = keyof typeof COPY;

async function signIn(page: Page, locale: Locale) {
  const copy = COPY[locale];
  await page.goto(`/${locale}/login`);
  await page.getByLabel(copy.email).fill("realtime@demo.cafe");
  await page.getByRole("textbox", { name: copy.password }).fill("Demo!2345");
  await page.getByRole("button", { name: copy.submit }).click();
  await page.waitForURL(`**/${locale}/dashboard`);
}

/** The order is a side pane from md and a bottom sheet on phones. */
async function openOrder(page: Page, locale: Locale) {
  if (page.viewportSize()!.width >= 768) return page.getByRole("complementary");
  await page.getByRole("button", { name: COPY[locale].showOrder }).click();
  return page.getByRole("dialog");
}

for (const locale of ["en", "tr"] as const) {
  const copy = COPY[locale];

  test(`${locale} takes, edits and empties a table order`, async ({
    page,
  }, testInfo) => {
    const tableId = `table-order-${testInfo.project.name}-${locale}-${testInfo.retry}`;
    const writes: string[] = [];
    page.on("request", (request) => {
      if (request.method() === "POST" && request.url().includes("/v1/bills"))
        writes.push(new URL(request.url()).pathname);
    });
    await signIn(page, locale);
    await page.goto(`/${locale}/tables/${tableId}/order`);
    await expect(page.getByText(copy.newOrder)).toBeVisible();
    await expectNoHorizontalOverflow(page);

    // Drafting alone leaves the table free.
    await page.getByRole("button", { name: copy.addTea }).click();
    await page.getByRole("button", { name: copy.addTea }).click();
    await page.getByLabel(copy.search).fill("sal");
    await page.getByRole("button", { name: copy.addSalep }).click();
    expect(writes).toEqual([]);

    await page.getByRole("button", { name: copy.save, exact: true }).click();
    await expect(page.getByText(copy.saved)).toBeVisible();
    expect(writes).toHaveLength(3);
    await expect(page.getByRole("timer")).toHaveText(/^00:0\d:\d\d$/);

    // Decrease one line and delete the other, then save again.
    let order = await openOrder(page, locale);
    await order.getByRole("button", { name: copy.less }).click();
    await order.getByRole("button", { name: copy.remove }).click();
    await expectNoHorizontalOverflow(page);
    await order.getByRole("button", { name: copy.save, exact: true }).click();
    await expect(page.getByText(copy.saved)).toBeVisible();

    await page.reload();
    order = await openOrder(page, locale);
    await expect(order.getByText(/52[.,]00/).last()).toBeVisible();
    await expect(order.getByText("Salep")).toHaveCount(0);
  });

  test(`${locale} table card opens the order page without a 404`, async ({
    page,
  }) => {
    await signIn(page, locale);
    await page.goto(`/${locale}/tables`);
    await page.getByRole("button", { name: copy.freeTable }).click();
    await page.waitForURL(`**/${locale}/tables/table-2/order`);
    expect(new URL(page.url()).pathname).toBe(
      `/${locale}/tables/table-2/order`,
    );
    await expect(page.getByRole("heading", { name: "Table 2" })).toBeVisible();

    // A dock tap asks before dropping unsaved products, then goes there.
    await page.getByRole("button", { name: copy.addTea }).click();
    await page.locator('[data-os-dock="true"] a[href$="/menu"]').click();
    await page.getByRole("button", { name: copy.leave }).click();
    await page.waitForURL((url) => url.pathname === `/${locale}/menu`);

    // The discarded product is gone when the table is opened again.
    await page.goBack();
    await expect(page.getByRole("heading", { name: "Table 2" })).toBeVisible();
    await expect(
      page.getByRole("button", { name: copy.save, exact: true }),
    ).toBeDisabled();
  });
}

test("primary order controls are large enough to tap", async ({ page }) => {
  await signIn(page, "tr");
  await page.goto("/tr/tables/table-order-touch/order");
  await page.getByRole("button", { name: COPY.tr.addTea }).waitFor();
  const small = await page
    .locator("[data-order-entry] button:visible")
    .evaluateAll((buttons) =>
      buttons
        .map((button) => ({
          name: button.getAttribute("aria-label") ?? button.textContent,
          box: button.getBoundingClientRect(),
        }))
        .filter(({ box }) => box.width < 44 || box.height < 44)
        .map(({ name }) => name),
    );
  expect(small).toEqual([]);
});

test("barcode scanning stays inside the search field on every phone", async ({
  page,
}, testInfo) => {
  // Long real-life names must not push the button off the screen.
  const long = "Soğuk ve sıcak özel içecekler, mevsim meyveli";
  for (const list of ["products", "categories"])
    await page.route(`**/v1/${list}?**`, async (route) => {
      const response = await route.fetch();
      const body = await response.json();
      for (const item of body.data) item.name = `${item.name} ${long}`;
      await route.fulfill({ response, json: body });
    });
  await signIn(page, "tr");
  await page.goto("/tr/tables/table-order-scan/order");
  const search = page.getByLabel("Ürün ara");
  const scan = page.getByRole("button", { name: "Barkod okut" });
  await search.waitFor();

  const phone = page.viewportSize()!.width < 768;
  const sizes = phone
    ? [
        [320, 568],
        [360, 640],
        [390, 844],
        [430, 932],
        [844, 390],
      ]
    : [[page.viewportSize()!.width, page.viewportSize()!.height]];
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width: width!, height: height! });
    await expect(scan).toBeInViewport({ ratio: 1 });
    await expectNoHorizontalOverflow(page);
    const [field, button] = [
      (await search.boundingBox())!,
      (await scan.boundingBox())!,
    ];
    expect(button.x).toBeGreaterThan(field.x);
    expect(button.x + button.width).toBeLessThanOrEqual(field.x + field.width);
    expect(field.x + field.width).toBeLessThanOrEqual(width!);
    if (width === 390)
      await testInfo.attach("change", { body: await page.screenshot() });
  }
  // Both buttons fit next to a typed text.
  await search.fill("çay");
  const clear = page.getByRole("button", { name: "Aramayı temizle" });
  const [clearBox, scanBox] = [
    (await clear.boundingBox())!,
    (await scan.boundingBox())!,
  ];
  expect(clearBox.x + clearBox.width).toBeLessThanOrEqual(scanBox.x);
  await testInfo.attach("change", { body: await page.screenshot() });
  await scan.click();
  await expect(page.getByRole("dialog")).toBeVisible();
});
