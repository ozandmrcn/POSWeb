/*
 * Marketing brand identity verification (plan 2.6). Runs in the 4 Playwright
 * projects (phone 320x568, tablet portrait 768x1024, tablet landscape
 * 1024x768, desktop 1280x800) for both locales on every marketing surface:
 * home, features, pricing, contact, the three legal drafts and the 404 page.
 * Asserts the brand is actually applied, not just present in source: the h1
 * uses the Fraunces display font, the hero/home brand illustration loads,
 * the hero panel background differs from the page background, and the size
 * rules still hold (no horizontal overflow, 16px+ body, 44px+ visible
 * interactive targets).
 */
import { test, expect, type Page } from "@playwright/test";
import { expectNoHorizontalOverflow } from "./overflow";

const LOCALES = ["en", "tr"] as const;
const PAGES = [
  { path: "/", name: "home" },
  { path: "/features", name: "features" },
  { path: "/pricing", name: "pricing" },
  { path: "/contact", name: "contact" },
  { path: "/terms", name: "terms" },
  { path: "/privacy", name: "privacy" },
  { path: "/cookies", name: "cookies" },
] as const;

async function expectBrandTypography(page: Page) {
  const h1Font = await page
    .locator("h1")
    .first()
    .evaluate((el) => getComputedStyle(el).fontFamily);
  expect(h1Font.toLowerCase()).toContain("fraunces");

  const bodyFontSize = await page.evaluate(() =>
    parseFloat(getComputedStyle(document.body).fontSize),
  );
  expect(bodyFontSize).toBeGreaterThanOrEqual(16);
}

async function expectTouchTargets(page: Page) {
  const elements = await page.evaluate(() => {
    const selectors = [
      "a[href]",
      "button:not([disabled])",
      "input:not([disabled]):not([type='hidden'])",
      "select:not([disabled])",
      "textarea:not([disabled])",
    ].join(", ");
    return Array.from(document.querySelectorAll<HTMLElement>(selectors))
      .filter((el) => {
        const style = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        return (
          rect.width > 1 &&
          rect.height > 1 &&
          style.display !== "none" &&
          style.visibility !== "hidden" &&
          rect.top < window.innerHeight &&
          rect.bottom > 0 &&
          rect.left < window.innerWidth &&
          rect.right > 0
        );
      })
      .map((el) => {
        const rect = el.getBoundingClientRect();
        return { width: rect.width, height: rect.height };
      });
  });
  for (const el of elements) {
    expect(el.width).toBeGreaterThanOrEqual(44);
    expect(el.height).toBeGreaterThanOrEqual(44);
  }
}

for (const locale of LOCALES) {
  for (const pageDef of PAGES) {
    test(`${locale} ${pageDef.name} keeps the brand and size rules`, async ({
      page,
    }) => {
      await page.goto(`/${locale}${pageDef.path}`);
      await expect(page.locator("h1").first()).toBeVisible();
      await expectNoHorizontalOverflow(page);
      await expectBrandTypography(page);
      await expectTouchTargets(page);

      if (pageDef.name === "home") {
        // The brand illustration loads (reserved box, real image content)
        // and the hero secondary panel differs from the page background.
        const heroImage = page.locator('main img[alt]:not([alt=""])').first();
        await expect(heroImage).toBeVisible();
        await expect
          .poll(() =>
            heroImage.evaluate((el) => (el as HTMLImageElement).naturalWidth),
          )
          .toBeGreaterThan(0);

        const { heroBg, bodyBg } = await page.evaluate(() => {
          const hero = document.querySelector("main section");
          return {
            heroBg: hero ? getComputedStyle(hero).backgroundColor : "",
            bodyBg: getComputedStyle(document.body).backgroundColor,
          };
        });
        expect(heroBg).not.toBe("");
        expect(heroBg).not.toEqual(bodyBg);
      }
    });
  }

  test(`${locale} 404 page carries the brand art and a home action`, async ({
    page,
  }) => {
    await page.goto(`/${locale}/this-page-does-not-exist`);
    await expect(page.locator("h1").first()).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await expectBrandTypography(page);
    await expectTouchTargets(page);

    const image = page.locator('main img[alt]:not([alt=""])').first();
    await expect(image).toBeVisible();
    await expect
      .poll(() => image.evaluate((el) => (el as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);

    const homeHref = await page
      .locator("main a[href]")
      .first()
      .getAttribute("href");
    expect(homeHref).toBe(`/${locale}`);
  });
}
