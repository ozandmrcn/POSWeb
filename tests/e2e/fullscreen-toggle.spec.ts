/*
 * E2E verification for Web PLAN 16.12: the fullscreen toggle on the settings
 * page enters fullscreen through the browser Fullscreen API on an explicit
 * user action and follows a browser-driven exit. The control requires no backend endpoint,
 * so the spec only signs in and opens the settings page.
 */
import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";
import { expectNoHorizontalOverflow } from "./overflow";

for (const locale of ["en", "tr"] as const) {
  test(`${locale} fullscreen toggle enters and exits fullscreen`, async ({
    page,
  }) => {
    await signIn(page);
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
