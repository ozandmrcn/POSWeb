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
  await menuButton.waitFor({ state: "attached", timeout: 5000 });
  await menuButton.waitFor({ state: "visible", timeout: 5000 });
  await menuButton.click();
  await page.waitForSelector('[data-marketing-nav="mobile"]', {
    state: "visible",
    timeout: 5000,
  });
}
