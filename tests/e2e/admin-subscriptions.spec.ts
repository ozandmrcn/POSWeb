/* The subscriptions workspace of the admin, on every viewport. */
import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow } from "./overflow";

for (const [locale, copy] of [
  [
    "en",
    {
      email: "Email",
      password: "Password",
      signIn: "Sign in",
      business: "Business",
      grant: "Grant manual subscription",
    },
  ],
  [
    "tr",
    {
      email: "E-posta",
      password: "Parola",
      signIn: "Giriş yap",
      business: "İşletme",
      grant: "Manuel abonelik ver",
    },
  ],
] as const) {
  test(`${locale} admin manages a business's subscription`, async ({
    page,
  }) => {
    await page.goto(`/${locale}/admin/login`);
    await page.getByLabel(copy.email).fill("admin@pos.example");
    await page.getByLabel(copy.password, { exact: true }).fill("Admin!2345");
    await page.getByRole("button", { name: copy.signIn }).click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/admin$`));

    await page.goto(`/${locale}/admin/subscriptions`);
    await page
      .getByLabel(copy.business, { exact: true })
      .selectOption("biz-e2e-1");
    await expect(page.getByRole("button", { name: copy.grant })).toBeVisible();
    await expectNoHorizontalOverflow(page);
  });
}
