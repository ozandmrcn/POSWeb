import { test, expect } from "@playwright/test";

async function openMobileMenuIfNeeded(page: import("@playwright/test").Page) {
  const menuButton = page.locator(
    'button[aria-controls="marketing-mobile-menu"]',
  );
  if (await menuButton.isVisible({ timeout: 5000 }).catch(() => false)) {
    await menuButton.click();
    await page.waitForSelector('[data-marketing-nav="mobile"]', {
      state: "visible",
      timeout: 5000,
    });
  }
}

async function clickThemeButton(
  page: import("@playwright/test").Page,
  name: string,
) {
  await openMobileMenuIfNeeded(page);
  await page.getByRole("button", { name }).click();
}

test("first visit renders dark", async ({ page }) => {
  await page.goto("/en");
  const isDark = await page.evaluate(() =>
    document.documentElement.classList.contains("dark"),
  );
  expect(isDark).toBe(true);
});

test("choosing light persists after reload", async ({ page }) => {
  await page.goto("/en");
  await clickThemeButton(page, "Light");
  await page.reload();
  const isDark = await page.evaluate(() =>
    document.documentElement.classList.contains("dark"),
  );
  expect(isDark).toBe(false);
});

test("system follows emulated color scheme", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/en");
  await clickThemeButton(page, "System");
  const isDark = await page.evaluate(() =>
    document.documentElement.classList.contains("dark"),
  );
  expect(isDark).toBe(false);
});

test("no horizontal overflow with switcher at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/en");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);
});
