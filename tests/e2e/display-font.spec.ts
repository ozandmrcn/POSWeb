import { test, expect } from "@playwright/test";

// Verifies the brand display font (Fraunces) is applied to headings on both
// locales, while body copy stays on the sans (Inter) font.
test.describe("display font", () => {
  for (const locale of ["en", "tr"]) {
    test(`${locale}: h1 uses display font`, async ({ page }) => {
      await page.goto(`/${locale}`);
      const h1Font = await page
        .locator("h1")
        .first()
        .evaluate((el) => getComputedStyle(el).fontFamily);
      const bodyFont = await page
        .locator("body")
        .evaluate((el) => getComputedStyle(el).fontFamily);
      expect(h1Font.toLowerCase()).toContain("fraunces");
      expect(bodyFont.toLowerCase()).not.toContain("fraunces");
    });
  }
});
