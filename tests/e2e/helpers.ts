/*
 * Shared helpers for the marketing e2e specs.
 * openMobileMenuIfNeeded opens the marketing mobile menu on phone viewports
 * (below the md breakpoint) and waits for it to be visible.
 */
import type { Page } from "@playwright/test";

const MD_BREAKPOINT = 768;

export async function openMobileMenuIfNeeded(page: Page): Promise<void> {
  const viewport = page.viewportSize();
  if (!viewport || viewport.width >= MD_BREAKPOINT) {
    return;
  }

  const menuButton = page.locator(
    'button[aria-controls="marketing-mobile-menu"]',
  );
  const mobileNav = '[data-marketing-nav="mobile"]';
  await menuButton.waitFor({ state: "attached", timeout: 5000 });
  await menuButton.waitFor({ state: "visible", timeout: 5000 });
  // The menu button is a React toggle: a click that lands before hydration
  // is lost, but clicking again once the panel is open would close it.
  // Check visibility before every click and only retry while closed.
  for (let attempt = 0; attempt < 10; attempt++) {
    if (await page.locator(mobileNav).isVisible()) {
      return;
    }
    await menuButton.click();
    try {
      await page.waitForSelector(mobileNav, {
        state: "visible",
        timeout: 1_000,
      });
      return;
    } catch {
      // The click was lost before hydration; loop and click again.
    }
  }
  await page.waitForSelector(mobileNav, { state: "visible", timeout: 5_000 });
}
