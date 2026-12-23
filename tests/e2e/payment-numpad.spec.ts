/*
 * Payment numpad e2e (Web PLAN 16.10). Enters a payment through the touch
 * keypad and through native keyboard entry against the mock backend, then
 * asserts the server-returned remaining and paid totals. Totals are never
 * recomputed on the client.
 */
import { expect, test } from "@playwright/test";
import { openCounterSale } from "./helpers";
import { expectNoHorizontalOverflow } from "./overflow";

function labels(locale: "en" | "tr") {
  return locale === "tr"
    ? { email: "E-posta", password: "Parola", submit: "Giriş yap" }
    : { email: "Email", password: "Password", submit: "Sign in" };
}

function choice(locale: "en" | "tr", keys: { en: string; tr: string }) {
  return keys[locale];
}

async function openCounterBill(
  page: import("@playwright/test").Page,
  locale: "en" | "tr",
) {
  const l = labels(locale);

  await page.goto(`/${locale}/login`);
  await page.getByLabel(l.email).fill("realtime@demo.cafe");
  await page.getByRole("textbox", { name: l.password }).fill("Demo!2345");
  await page.getByRole("button", { name: l.submit }).click();
  await page.waitForURL(`**/${locale}/dashboard`);

  await page.goto(`/${locale}/bills`);
  await openCounterSale(
    page,
    choice(locale, { en: "New counter sale", tr: "Yeni kasa satışı" }),
  );
  await expect(
    page.getByRole("heading", {
      name: choice(locale, { en: "Counter", tr: "Kasa" }),
    }),
  ).toBeVisible();
}

for (const locale of ["en", "tr"] as const) {
  const remainingLabel = choice(locale, { en: "Remaining", tr: "Kalan" });
  const paidLabel = choice(locale, { en: "Paid", tr: "Ödenen" });
  const takePayment = choice(locale, { en: "Take payment", tr: "Ödeme al" });
  const closeBill = choice(locale, { en: "Close bill", tr: "Hesabı kapat" });
  const keypad = choice(locale, { en: "Keypad", tr: "Tuş takımı" });
  const keyboard = choice(locale, { en: "Keyboard", tr: "Klavye" });
  const money = choice(locale, { en: "10.00", tr: "10,00" });
  const zero = choice(locale, { en: "0.00", tr: "0,00" });
  const barcodeLabel = choice(locale, {
    en: "Product barcode",
    tr: "Ürün barkodu",
  });
  const paymentAmountLabel = choice(locale, {
    en: "Payment amount",
    tr: "Ödeme tutarı",
  });
  const paymentSlip = choice(locale, { en: "Payment slip", tr: "Ödeme fişi" });

  test(`${locale} pays with the numeric keypad`, async ({ page }) => {
    await openCounterBill(page, locale);

    // The mock sells one coffee for 1000 kurus (10.00 TRY).
    await page.getByLabel(barcodeLabel).fill("8690000000012");
    await page.getByLabel(barcodeLabel).press("Enter");
    await expect(page.getByText("Barcode coffee")).toBeVisible();

    // The keypad is the default input mode: 1 then 0 means 10.00 TRY.
    await expect(page.getByRole("button", { name: keypad })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.getByLabel("1").click();
    await page.getByLabel("0").click();

    await page.getByRole("button", { name: takePayment }).click();

    // The server owns the totals; only server-returned values are asserted.
    await expect(
      page.getByText(remainingLabel).first().locator(".."),
    ).toContainText(zero);
    await expect(page.getByText(paidLabel).first().locator("..")).toContainText(
      money,
    );
    await expectNoHorizontalOverflow(page);

    await page.getByRole("button", { name: closeBill }).click();
    await expect(
      page.getByRole("heading", { name: paymentSlip }),
    ).toBeVisible();
  });

  test(`${locale} pays with native keyboard entry`, async ({ page }) => {
    await openCounterBill(page, locale);

    await page.getByLabel(barcodeLabel).fill("8690000000012");
    await page.getByLabel(barcodeLabel).press("Enter");
    await expect(page.getByText("Barcode coffee")).toBeVisible();

    await page.getByRole("button", { name: keyboard }).click();
    await page.getByLabel(paymentAmountLabel).fill("10");

    await page.getByRole("button", { name: takePayment }).click();

    await expect(
      page.getByText(remainingLabel).first().locator(".."),
    ).toContainText(zero);
    await expect(page.getByText(paidLabel).first().locator("..")).toContainText(
      money,
    );
    await expectNoHorizontalOverflow(page);
  });
}
