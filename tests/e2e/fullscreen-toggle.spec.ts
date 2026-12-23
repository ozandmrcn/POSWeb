/*
 * E2E verification for Web PLAN 16.12: the fullscreen toggle on the settings
 * page enters fullscreen through the browser Fullscreen API on an explicit
 * user action and follows a browser-driven exit. The control requires no backend endpoint,
 * so the spec only signs in and opens the settings page.
 */
import { expect, test, type Page } from "@playwright/test";
import { expectNoHorizontalOverflow } from "./overflow";

const labels = {
  en: { email: "Email", password: "Password", submit: "Sign in" },
  tr: { email: "E-posta", password: "Parola", submit: "Giriş yap" },
};

async function signIn(page: Page, locale: "en" | "tr") {
  const l = labels[locale];
  await page.goto(`/${locale}/login`);
  await page.getByLabel(l.email).fill("realtime@demo.cafe");
  await page.getByRole("textbox", { name: l.password }).fill("Demo!2345");
  await page.getByRole("button", { name: l.submit }).click();
  await page.waitForURL(`**/${locale}/dashboard`);
}

for (const locale of ["en", "tr"] as const) {
  test(`${locale} fullscreen toggle enters and exits fullscreen`, async ({
    page,
  }) => {
    await signIn(page, locale);
    await page.goto(`/${locale}/settings`);

    const toggleName =
      locale === "en"
        ? "Toggle Fullscreen application"
        : "Tam ekran uygulamasını aç/kapat";
    const toggle = page.getByRole("button", { name: toggleName });
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");

    await toggle.click();
    // Entering and leaving fullscreen are asynchronous browser transitions.
    const isFullscreen = () =>
      page.evaluate(() => document.fullscreenElement !== null);
    await expect.poll(isFullscreen).toBe(true);
    await expect(toggle).toHaveAttribute("aria-pressed", "true");

    // Escape is handled by the browser's own UI, which headless Chromium does
    // not have. Leaving through the API fires the same `fullscreenchange`.
    await page.evaluate(() => document.exitFullscreen());
    await expect.poll(isFullscreen).toBe(false);
    await expect(toggle).toHaveAttribute("aria-pressed", "false");

    await expectNoHorizontalOverflow(page);
  });
}
