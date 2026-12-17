/*
 * Admin design reference access (Web PLAN 9.6).
 *
 * Proves the old public URLs no longer expose the references and that both
 * moved pages render only after the separate admin login.
 */
import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow } from "./overflow";

const CASES = [
  {
    locale: "en",
    tokensTitle: "Design tokens",
    componentsTitle: "Core components",
  },
  {
    locale: "tr",
    tokensTitle: "Tasarım tokenları",
    componentsTitle: "Temel bileşenler",
  },
] as const;

for (const item of CASES) {
  test(`protects and renders design references (${item.locale})`, async ({
    page,
  }) => {
    await page.goto(`/${item.locale}/admin/design/tokens`);
    await expect(page).toHaveURL(new RegExp(`/${item.locale}/admin/login$`));

    await page
      .getByLabel(item.locale === "en" ? "Email" : "E-posta")
      .fill("admin@pos.example");
    await page
      .getByLabel(item.locale === "en" ? "Password" : "Parola", { exact: true })
      .fill("Admin!2345");
    await page
      .getByRole("button", {
        name: item.locale === "en" ? "Sign in" : "Giriş yap",
      })
      .click();
    await expect(page).toHaveURL(new RegExp(`/${item.locale}/admin$`));

    await page.goto(`/${item.locale}/admin/design/tokens`);
    await expect(
      page.getByRole("heading", { name: item.tokensTitle }),
    ).toBeVisible();
    await expectNoHorizontalOverflow(page);

    await page.goto(`/${item.locale}/admin/design/components`);
    await expect(
      page.getByRole("heading", { name: item.componentsTitle }),
    ).toBeVisible();
    await expectNoHorizontalOverflow(page);
  });
}

for (const item of CASES) {
  for (const oldPath of ["tokens", "components"] as const) {
    test(`old public ${oldPath} URL is protected (${item.locale})`, async ({
      page,
    }) => {
      await page.goto(`/${item.locale}/${oldPath}`);
      await expect(page).toHaveURL(new RegExp(`/${item.locale}/admin/login$`));
      await expectNoHorizontalOverflow(page);
    });
  }
}
