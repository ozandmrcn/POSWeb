/*
 * Responsive admin shell coverage. The header is shared by every admin route,
 * so this keeps the dashboard-style hierarchy and phone wrapping behavior
 * protected across the configured phone, tablet, and desktop projects.
 */
import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow } from "./overflow";

const COPY = {
  en: {
    overview: "Overview",
    workspace: "Control center",
    email: "Email",
    password: "Password",
    signIn: "Sign in",
    commandCenter: "Admin command center",
    loadedBusinesses: "Businesses loaded",
    switchToLight: "Switch to light mode",
    switchToDark: "Switch to dark mode",
  },
  tr: {
    overview: "Genel bakış",
    workspace: "Kontrol merkezi",
    email: "E-posta",
    password: "Parola",
    signIn: "Giriş yap",
    commandCenter: "Yönetim kontrol merkezi",
    loadedBusinesses: "Yüklenen işletmeler",
    switchToLight: "Açık moda geç",
    switchToDark: "Koyu moda geç",
  },
} as const;

for (const locale of ["en", "tr"] as const) {
  test(`renders the dashboard-style admin header (${locale})`, async ({
    page,
  }) => {
    const copy = COPY[locale];

    await page.goto(`/${locale}/admin/login`);
    await page.getByLabel(copy.email).fill("admin@pos.example");
    await page.getByLabel(copy.password, { exact: true }).fill("Admin!2345");
    await page.getByRole("button", { name: copy.signIn }).click();
    await expect(page).toHaveURL(new RegExp(`/${locale}/admin$`));

    const header = page.getByRole("banner");
    await expect(header).toBeVisible();
    await expect(header).toContainText(copy.workspace);
    await expect(header).toContainText(copy.overview);
    await expect(
      page.getByRole("heading", { name: copy.commandCenter }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("main")
        .getByText(copy.loadedBusinesses, { exact: true })
        .first(),
    ).toBeVisible();
    await page.getByRole("button", { name: copy.switchToLight }).click();
    await expect(
      page.getByRole("button", { name: copy.switchToDark }),
    ).toBeVisible();
    await expectNoHorizontalOverflow(page);
  });
}
