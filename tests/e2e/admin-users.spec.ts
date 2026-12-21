/*
 * Admin user administration workspace (Web PLAN 9R.3).
 *
 * Covers the business-scoped user admin page: select business, view roster,
 * create a user (temporary password shown once), and deactivate a non-owner.
 */
import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow } from "./overflow";

const C = {
  en: {
    email: "Email",
    password: "Password",
    signIn: "Sign in",
    usersTitle: "User administration",
    selectBusiness: "Business",
    cafeMavi: "Cafe Mavi",
    createUser: "Create user",
    name: "Name",
    reason: "Reason",
    confirmDeactivate: "Confirm deactivation",
    done: "Done",
    tempPassword: "Temp-E2E-123!",
    deactivate: "Deactivate",
  },
  tr: {
    email: "E-posta",
    password: "Parola",
    signIn: "Giriş yap",
    usersTitle: "Kullanıcı yönetimi",
    selectBusiness: "İşletme",
    cafeMavi: "Cafe Mavi",
    createUser: "Kullanıcı oluştur",
    name: "Ad",
    reason: "Gerekçe",
    confirmDeactivate: "Devre dışı bırakmayı onayla",
    done: "Tamam",
    tempPassword: "Temp-E2E-123!",
    deactivate: "Devre dışı bırak",
  },
} as const;

for (const locale of ["en", "tr"] as const) {
  test(`admin can manage users for a selected business (${locale})`, async ({
    page,
  }) => {
    const c = C[locale];

    await page.goto(`/${locale}/admin/users`);
    await expect(page).toHaveURL(new RegExp(`/${locale}/admin/login$`));

    await page.getByLabel(c.email).fill("admin@pos.example");
    await page.getByLabel(c.password, { exact: true }).fill("Admin!2345");
    await page.getByRole("button", { name: c.signIn }).click();

    await expect(page).toHaveURL(new RegExp(`/${locale}/admin$`));
    await page.goto(`/${locale}/admin/users`);
    await expect(
      page.getByRole("heading", { name: c.usersTitle }),
    ).toBeVisible();

    await page.getByLabel(c.selectBusiness).selectOption("biz-e2e-1");
    await expect(
      page.getByText("Ayse Yilmaz").locator("visible=true").first(),
    ).toBeVisible();
    await expect(
      page.getByText("owner@cafemavi.com").locator("visible=true").first(),
    ).toBeVisible();
    await expectNoHorizontalOverflow(page);

    // Create user: temporary password is shown once.
    await page.getByRole("button", { name: c.createUser }).click();
    await page.getByLabel(c.name).fill("New Cashier");
    await page.getByLabel(c.email).fill("cashier@example.com");
    await page.getByLabel(c.reason).fill("Staffing change");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: c.createUser })
      .click();
    await expect(page.getByText(c.tempPassword)).toBeVisible();
    await page.getByRole("button", { name: c.done }).click();
    await expect(page.getByText(c.tempPassword)).toHaveCount(0);

    // Deactivate non-owner member.
    await page
      .getByRole("button", { name: c.deactivate })
      .locator("visible=true")
      .first()
      .click();
    await page.getByLabel(c.reason).fill("Left business");
    await page
      .getByRole("dialog")
      .getByRole("button", { name: c.confirmDeactivate })
      .click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expectNoHorizontalOverflow(page);
  });
}
