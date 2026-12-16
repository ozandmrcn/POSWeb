/*
 * Signed-out POS routes must be protected before a shell can render. This
 * viewport spec checks the redirect and keeps the login surface overflow-free
 * across the POS viewport projects.
 */
import { test, expect } from "@playwright/test";

for (const locale of ["en", "tr"] as const) {
  for (const path of ["/dashboard", "/tables"] as const) {
    test(`${locale} ${path} redirects signed-out users cleanly`, async ({
      page,
    }) => {
      await page.goto(`/${locale}${path}`);
      await expect(page).toHaveURL(`/${locale}/login`);

      const metrics = await page.evaluate(() => {
        return {
          documentFitsViewport:
            document.scrollingElement!.scrollHeight <= window.innerHeight + 1,
        };
      });

      expect(metrics.documentFitsViewport).toBe(true);
    });
  }
}
