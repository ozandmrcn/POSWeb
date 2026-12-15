import { test, expect } from "@playwright/test";
import { openMobileMenuIfNeeded } from "./helpers";

async function clickThemeButton(
  page: import("@playwright/test").Page,
  name: string,
) {
  await openMobileMenuIfNeeded(page);
  const button = page.getByRole("button", { name });
  await button.click();
  // A Playwright click can land before React hydration attaches onClick,
  // which loses the click and the theme cookie is never written; after a
  // reload the bootstrap script then falls back to dark. Poll for the
  // cookie the handler writes and click again while it is missing --
  // re-applying the same theme is idempotent, so this waits for hydration
  // without masking a handler that never runs.
  const expected = name.toLowerCase();
  await expect
    .poll(
      async () => {
        const cookies = await page.context().cookies();
        const value = cookies.find((cookie) => cookie.name === "theme")?.value;
        if (value !== expected) {
          await button.click();
        }
        return value;
      },
      { timeout: 15_000 },
    )
    .toBe(expected);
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
