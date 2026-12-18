/*
 * Signed-out POS routes must be protected before a shell can render. This
 * viewport spec checks the redirect and keeps the login surface free of
 * horizontal overflow across the POS viewport projects. Auth screens may
 * scroll vertically on short phones because their marketing footer and form
 * content are intentionally reachable.
 */
import { test, expect } from "@playwright/test";

for (const locale of ["en", "tr"] as const) {
  for (const path of [
    "/dashboard",
    "/tables",
    "/stock",
    "/qr-menus",
  ] as const) {
    test(`${locale} ${path} redirects signed-out users cleanly`, async ({
      page,
    }) => {
      await page.goto(`/${locale}${path}`);
      await expect(page).toHaveURL(`/${locale}/login`);

      const metrics = await page.evaluate(() => ({
        documentFitsWidth:
          document.scrollingElement!.scrollWidth <= window.innerWidth + 1,
      }));

      expect(metrics.documentFitsWidth).toBe(true);
    });
  }
}
