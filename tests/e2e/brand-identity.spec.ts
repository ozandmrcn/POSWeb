/*
 * Brand identity verification across viewports, themes and locales (plan 1.6, Slice 5).
 * Viewports come from the 4 Playwright projects defined in playwright.config.ts
 * (phone 320x568, tablet portrait 768x1024, tablet landscape 1024x768, desktop
 * 1280x800), not from this spec. Covers the protected admin design references,
 * marketing home,
 * app dashboard and admin overview in dark (default), light and system themes,
 * en and tr. Asserts: no horizontal overflow, body at least 16px, every visible
 * interactive element at least 44px, visible focus ring on Tab, background color
 * differs between dark and light. Reuses tests/e2e/overflow.ts helper.
 */

import { test, expect, type Page } from "@playwright/test";
import { expectNoHorizontalOverflow } from "./overflow";

const THEMES = ["dark", "light", "system"] as const;
const LOCALES = ["en", "tr"] as const;
const PAGES = [
  { path: "/admin/design/tokens", name: "tokens" },
  { path: "/admin/design/components", name: "components" },
  { path: "/", name: "marketing-home" },
  { path: "/dashboard", name: "app-dashboard" },
  { path: "/admin", name: "admin-overview" },
] as const;

async function setTheme(page: Page, theme: (typeof THEMES)[number]) {
  await page.evaluate((t) => {
    document.cookie = `theme=${t}; Path=/; Max-Age=31536000; SameSite=Lax`;
    const isDark =
      t === "dark" ||
      (t === "system" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", isDark);
    document.documentElement.style.colorScheme = isDark ? "dark" : "light";
  }, theme);
}

async function getBodyFontSize(page: Page): Promise<number> {
  return page.evaluate(() => {
    const style = window.getComputedStyle(document.body);
    return parseFloat(style.fontSize);
  });
}

async function getVisibleInteractiveElements(
  page: Page,
): Promise<Array<{ x: number; y: number; width: number; height: number }>> {
  return page.evaluate(() => {
    const interactiveSelectors = [
      "a[href]",
      "button:not([disabled])",
      "input:not([disabled]):not([type='hidden'])",
      "select:not([disabled])",
      "textarea:not([disabled])",
      "[role='button']:not([aria-disabled='true'])",
      "[role='link']",
      "[role='menuitem']",
      "[role='tab']",
      "[role='checkbox']:not([aria-disabled='true'])",
      "[role='radio']:not([aria-disabled='true'])",
      "[role='switch']:not([aria-disabled='true'])",
      "[tabindex]:not([tabindex='-1'])",
    ].join(", ");

    const elements = Array.from(
      document.querySelectorAll<HTMLElement>(interactiveSelectors),
    );
    const visible = elements.filter((el) => {
      const style = window.getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      // Exclude intentionally tiny proxy elements (e.g., Base UI select's 1x1 hidden input)
      const isTinyProxy = rect.width <= 1 && rect.height <= 1;
      return (
        !isTinyProxy &&
        style.display !== "none" &&
        style.visibility !== "hidden" &&
        style.opacity !== "0" &&
        rect.width > 0 &&
        rect.height > 0 &&
        rect.top < window.innerHeight &&
        rect.bottom > 0 &&
        rect.left < window.innerWidth &&
        rect.right > 0
      );
    });
    return visible.map((el) => {
      // A radio or checkbox inside a label is activated by the whole label, so
      // the label is its touch target.
      const target =
        el.matches("input[type='radio'], input[type='checkbox']") &&
        el.closest("label");
      const rect = (target || el).getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    });
  });
}

async function checkFocusRing(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    // Find a focusable element that should have a visible focus ring
    // Prefer buttons, links, inputs that are visibly interactive
    const candidates = Array.from(
      document.querySelectorAll<HTMLElement>(
        "a[href], button:not([disabled]), input:not([disabled]):not([type='hidden']), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])",
      ),
    ).filter((el) => {
      const style = window.getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      return (
        style.display !== "none" &&
        style.visibility !== "hidden" &&
        style.opacity !== "0" &&
        rect.width > 0 &&
        rect.height > 0 &&
        rect.top < window.innerHeight &&
        rect.bottom > 0 &&
        rect.left < window.innerWidth &&
        rect.right > 0
      );
    });

    if (candidates.length === 0) return false;

    // Focus the first candidate and check for focus-visible styles
    const focusable = candidates[0];
    focusable.focus();

    // Also check :focus-visible pseudo-class by simulating keyboard focus
    focusable.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab" }));

    const style = window.getComputedStyle(focusable);
    const hasOutline =
      style.outlineWidth !== "0px" &&
      style.outlineStyle !== "none" &&
      style.outlineColor !== "transparent" &&
      style.outlineColor !== "rgba(0, 0, 0, 0)";
    const hasBoxShadow = style.boxShadow !== "none" && style.boxShadow !== "";
    return hasOutline || hasBoxShadow;
  });
}

async function getPageBackgroundColor(page: Page): Promise<string> {
  return page.evaluate(() => {
    // Check body background, fallback to documentElement
    const bodyStyle = window.getComputedStyle(document.body);
    const bg = bodyStyle.backgroundColor;
    if (bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent") {
      return bg;
    }
    const htmlStyle = window.getComputedStyle(document.documentElement);
    return htmlStyle.backgroundColor;
  });
}

for (const locale of LOCALES) {
  for (const theme of THEMES) {
    for (const pageDef of PAGES) {
      test(`${locale} ${pageDef.name} ${theme}`, async ({ page }) => {
        const url = `/${locale}${pageDef.path}`;
        await page.goto(url);
        if (pageDef.path === "/dashboard") {
          await expect(page).toHaveURL(`/${locale}/login`);
        }
        await setTheme(page, theme);
        // Wait for theme to apply
        await page.waitForTimeout(100);

        // 1. No horizontal overflow
        await expectNoHorizontalOverflow(page);

        // 2. Body text at least 16px
        const bodyFontSize = await getBodyFontSize(page);
        expect(bodyFontSize).toBeGreaterThanOrEqual(16);

        // 3. Every visible interactive element at least 44px
        const elements = await getVisibleInteractiveElements(page);
        for (const el of elements) {
          expect(el.width).toBeGreaterThanOrEqual(44);
          expect(el.height).toBeGreaterThanOrEqual(44);
        }

        // 4. Visible focus ring on Tab
        const hasFocusRing = await checkFocusRing(page);
        expect(hasFocusRing).toBe(true);
      });
    }
  }

  // Cross-theme background color comparison
  test(`${locale} background differs between dark and light on all pages`, async ({
    page,
  }) => {
    const darkColors: Record<string, string> = {};
    const lightColors: Record<string, string> = {};

    for (const pageDef of PAGES) {
      const url = `/${locale}${pageDef.path}`;

      await page.goto(url);
      await setTheme(page, "dark");
      await page.waitForTimeout(100);
      darkColors[pageDef.name] = await getPageBackgroundColor(page);

      await page.goto(url);
      await setTheme(page, "light");
      await page.waitForTimeout(100);
      lightColors[pageDef.name] = await getPageBackgroundColor(page);
    }

    for (const pageDef of PAGES) {
      expect(darkColors[pageDef.name]).not.toEqual(lightColors[pageDef.name]);
    }
  });
}

// 200% zoom case (desktop project only): real simulation via a 640x400 viewport
// with deviceScaleFactor 2 (1280 CSS px effective width at 200% zoom).
test.describe("Brand identity @ desktop-200pct", () => {
  test.use({
    viewport: { width: 640, height: 400 },
    deviceScaleFactor: 2,
  });

  test.beforeEach(async ({ page }, testInfo) => {
    if (testInfo.project.name !== "desktop") {
      test.skip(true, "desktop project only");
    }
    await page.goto("/en");
  });

  for (const locale of LOCALES) {
    for (const theme of THEMES) {
      for (const pageDef of PAGES) {
        test(`${locale} ${pageDef.name} ${theme}`, async ({ page }) => {
          const url = `/${locale}${pageDef.path}`;
          await page.goto(url);
          if (pageDef.path === "/dashboard") {
            await expect(page).toHaveURL(`/${locale}/login`);
          }
          await setTheme(page, theme);
          await page.waitForTimeout(100);

          await expectNoHorizontalOverflow(page);

          const bodyFontSize = await getBodyFontSize(page);
          expect(bodyFontSize).toBeGreaterThanOrEqual(16);

          const elements = await getVisibleInteractiveElements(page);
          for (const el of elements) {
            expect(el.width).toBeGreaterThanOrEqual(44);
            expect(el.height).toBeGreaterThanOrEqual(44);
          }

          const hasFocusRing = await checkFocusRing(page);
          expect(hasFocusRing).toBe(true);
        });
      }
    }

    // Ten full page loads (5 pages x 2 themes) at 200% zoom; under the
    // parallel dev-server load of the full suite this legitimately needs
    // more than the 30s default. Assertions are unchanged.
    test(`${locale} background differs between dark and light on all pages`, async ({
      page,
    }) => {
      test.setTimeout(90_000);
      const darkColors: Record<string, string> = {};
      const lightColors: Record<string, string> = {};

      for (const pageDef of PAGES) {
        const url = `/${locale}${pageDef.path}`;

        await page.goto(url);
        await setTheme(page, "dark");
        await page.waitForTimeout(100);
        darkColors[pageDef.name] = await getPageBackgroundColor(page);

        await page.goto(url);
        await setTheme(page, "light");
        await page.waitForTimeout(100);
        lightColors[pageDef.name] = await getPageBackgroundColor(page);
      }

      for (const pageDef of PAGES) {
        expect(darkColors[pageDef.name]).not.toEqual(lightColors[pageDef.name]);
      }
    });
  }
});
