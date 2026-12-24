/*
 * Paying a table against the mock backend: the "…" menu order, the payment
 * screen as a dialog and as a full page after a reload, paying by product,
 * undo, and quick pay. Every test uses its own table, because the projects
 * share one mock backend.
 */
import { expect, test, type Page } from "@playwright/test";
import { expectNoHorizontalOverflow } from "./overflow";

const COPY = {
  en: {
    email: "Email",
    password: "Password",
    submit: "Sign in",
    addTea: /^Add Turkish tea/,
    addSalep: /^Add Salep/,
    save: "Save",
    saved: "Order saved.",
    actions: "Table actions",
    order: ["Pay", "Quick pay", "Cancel bill", "Print", "Move table"],
    pay: "Pay",
    quickPay: /^Quick pay/,
    card: "Card",
    cash: "Cash",
    undo: "Undo",
    payClose: "Pay & close",
    leaveTitle: "Leave without saving?",
    leave: "Leave without saving",
    actionType: "What to do",
    payPrintClose: "Pay, print & close",
    newOrder: "New order",
  },
  tr: {
    email: "E-posta",
    password: "Parola",
    submit: "Giriş yap",
    addTea: /^Turkish tea ekle/,
    addSalep: /^Salep ekle/,
    save: "Kaydet",
    saved: "Sipariş kaydedildi.",
    actions: "Masa işlemleri",
    order: ["Öde", "Hızlı öde", "İptal", "Yazdır", "Masayı taşı"],
    pay: "Öde",
    quickPay: /^Hızlı öde/,
    card: "Kredi kartı",
    cash: "Nakit",
    undo: "Geri al",
    payClose: "Öde ve kapat",
    leaveTitle: "Kaydetmeden çıkılsın mı?",
    leave: "Kaydetmeden çık",
    actionType: "İşlem tipi",
    payPrintClose: "Öde, yazdır ve kapat",
    newOrder: "Yeni sipariş",
  },
} as const;
type Locale = keyof typeof COPY;

/** Signs in and saves one tea (52) and two saleps (280) on the table. */
async function takeOrder(page: Page, locale: Locale, tableId: string) {
  const copy = COPY[locale];
  await page.addInitScript(() => {
    window.print = () => {
      document.documentElement.dataset.printed = "true";
    };
  });
  await page.goto(`/${locale}/login`);
  await page.getByLabel(copy.email).fill("realtime@demo.cafe");
  await page.getByRole("textbox", { name: copy.password }).fill("Demo!2345");
  await page.getByRole("button", { name: copy.submit }).click();
  await page.waitForURL(`**/${locale}/dashboard`);
  await page.goto(`/${locale}/tables/${tableId}/order`);
  await page.getByRole("button", { name: copy.addTea }).click();
  await page.getByRole("button", { name: copy.addSalep }).click();
  await page.getByRole("button", { name: copy.addSalep }).click();
  await page.getByRole("button", { name: copy.save, exact: true }).click();
  await expect(page.getByText(copy.saved)).toBeVisible();
}

for (const locale of ["en", "tr"] as const) {
  const copy = COPY[locale];

  test(`${locale} pays by product and closes the table`, async ({
    page,
  }, testInfo) => {
    const tableId = `table-order-pay-${testInfo.project.name}-${locale}-${testInfo.retry}`;
    const payments: { method: string; amountKurus: number }[] = [];
    page.on("request", (request) => {
      if (request.method() === "POST" && request.url().endsWith("/payments"))
        payments.push(request.postDataJSON());
    });
    await takeOrder(page, locale, tableId);
    // The opener stays visible after the refetch that follows a save.
    await page.reload();
    await expect(page.getByText(/Realtime Owner/)).toBeVisible();

    await page.getByRole("button", { name: copy.actions }).click();
    const tiles = page.locator("[data-table-action]");
    for (const [index, label] of copy.order.entries())
      await expect(tiles.nth(index)).toContainText(label);
    await expectNoHorizontalOverflow(page);
    await tiles.first().click();
    await page.waitForURL(`**/${locale}/tables/${tableId}/pay`);
    const dialog = page.locator('[data-payment-workspace="dialog"]');
    await expect(dialog).toBeVisible();
    // The dialog loads this table's bill, not only an empty frame.
    await expect(dialog.getByRole("button", { name: copy.cash })).toBeVisible();
    await expectNoHorizontalOverflow(page);

    // Reloading the same address shows it as a full page.
    await page.reload();
    const screen = page.locator('[data-payment-workspace="page"]');
    await expect(screen).toBeVisible();
    await expect(dialog).toHaveCount(0);
    await expectNoHorizontalOverflow(page);
    expect(
      await screen.locator("button:visible").evaluateAll(
        (buttons) =>
          buttons.filter((button) => {
            const box = button.getBoundingClientRect();
            return box.width < 44 || box.height < 44;
          }).length,
      ),
    ).toBe(0);

    const close = screen.getByRole("button", { name: copy.payClose });
    const drafts = screen.locator("[data-draft-payment]");
    await expect(close).toBeDisabled();
    // The tea by card; undo takes the payment back, then pay it again.
    await screen.getByRole("button", { name: /1 × Turkish tea/ }).click();
    await expect(screen.locator("[data-to-pay]")).toContainText(/52[.,]00/);
    await screen.getByRole("button", { name: copy.card, exact: true }).click();
    await expect(drafts).toHaveCount(1);
    await screen.getByRole("button", { name: copy.undo }).click();
    await expect(drafts).toHaveCount(0);
    await screen.getByRole("button", { name: copy.card, exact: true }).click();
    // With nothing chosen, a method takes everything that is left.
    await screen.getByRole("button", { name: copy.cash }).click();
    await expect(drafts).toHaveCount(2);
    // Every line shows the icon of its own method.
    for (const [index, method] of ["CARD", "CASH"].entries())
      await expect(
        drafts.nth(index).locator(`[data-method-icon="${method}"]`),
      ).toBeVisible();
    expect(payments).toEqual([]);

    await close.click();
    await page.waitForURL(`**/${locale}/tables`);
    expect(
      payments.map(({ method, amountKurus }) => [method, amountKurus]),
    ).toEqual([
      ["CARD", 5200],
      ["CASH", 28000],
    ]);
  });

  test(`${locale} quick pay takes everything, prints and closes`, async ({
    page,
  }, testInfo) => {
    const tableId = `table-order-quick-${testInfo.project.name}-${locale}-${testInfo.retry}`;
    await takeOrder(page, locale, tableId);
    await page.getByRole("button", { name: copy.actions }).click();
    await page.getByRole("button", { name: copy.quickPay }).click();
    await page
      .getByLabel(copy.actionType)
      .selectOption({ label: copy.payPrintClose });
    await expectNoHorizontalOverflow(page);
    await page.getByRole("button", { name: copy.cash }).click();
    await expect(page.locator("html")).toHaveAttribute("data-printed", "true");
    await expect(page.getByText(copy.newOrder)).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
}

test("clicking outside closes the payment dialog, unsaved parts ask first", async ({
  page,
}, testInfo) => {
  test.skip(
    page.viewportSize()!.width < 768,
    "On phones the payment screen covers everything.",
  );
  const copy = COPY.tr;
  const tableId = `table-order-out-${testInfo.project.name}-${testInfo.retry}`;
  await takeOrder(page, "tr", tableId);
  const openPayment = async () => {
    await page.getByRole("button", { name: copy.actions }).click();
    await page.locator('[data-table-action="pay"]').click();
    await expect(
      page.locator('[data-payment-workspace="dialog"]'),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: copy.cash })).toBeVisible();
  };

  await openPayment();
  await page.mouse.click(3, 3);
  await page.waitForURL(`**/tr/tables/${tableId}/order`);
  await expect(page.locator("[data-payment-workspace]")).toHaveCount(0);

  await openPayment();
  await page.getByRole("button", { name: copy.cash }).click();
  await page.mouse.click(3, 3);
  await expect(page.getByText(copy.leaveTitle)).toBeVisible();
  await page.getByRole("button", { name: copy.leave }).click();
  await page.waitForURL(`**/tr/tables/${tableId}/order`);
  await expect(page.locator("[data-payment-workspace]")).toHaveCount(0);

  // The given-up payment does not come back.
  await openPayment();
  await expect(page.locator("[data-draft-payment]")).toHaveCount(0);
});
