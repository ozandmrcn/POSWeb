/*
 * Shared helpers for the e2e specs.
 * openMobileMenuIfNeeded opens the marketing mobile menu on phone viewports
 * (below the md breakpoint) and waits for it to be visible.
 * openCounterSale starts a counter bill and waits until it is selected.
 */
import { expect, type Page } from "@playwright/test";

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

/*
 * Parallel specs share one mock business, so another spec's counter bill may
 * already be selected and a visible "Counter" heading proves nothing. Wait
 * until the URL selects the bill this click created.
 */
export async function openCounterSale(
  page: Page,
  buttonName: string,
): Promise<void> {
  const created = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/v1/bills" &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: buttonName }).click();
  const response = await created;
  expect(response.status()).toBe(201);
  const bill = (await response.json()) as { id: string };
  await page.waitForURL((url) => url.searchParams.get("billId") === bill.id);
}
