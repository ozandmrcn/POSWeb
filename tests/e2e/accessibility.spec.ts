/*
 * Key-flow accessibility checks for the release pass. These tests exercise
 * the shared shell contract without requiring a third-party axe dependency:
 * every surface exposes a localized skip link, and activating it moves focus
 * to the keyboard-reachable content region.
 */
import { expect, test } from "@playwright/test";

const pages = [
  { locale: "en", path: "/" },
  { locale: "tr", path: "/" },
  { locale: "en", path: "/admin/login" },
  { locale: "tr", path: "/admin/login" },
] as const;

for (const { locale, path } of pages) {
  test(`${locale} ${path} exposes a working skip link`, async ({ page }) => {
    await page.goto(`/${locale}${path}`);

    const skipLink = page.locator('a[href="#main-content"]');
    await expect(skipLink).toHaveText(
      locale === "tr" ? "İçeriğe geç" : "Skip to content",
    );

    await skipLink.focus();
    await expect(skipLink).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator("#main-content")).toBeFocused();
  });
}
