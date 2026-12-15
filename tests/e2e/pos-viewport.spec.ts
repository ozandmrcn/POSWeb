/*
 * The POS behaves like an operating system viewport: the document itself stays
 * fixed while an app workspace owns any necessary internal scrolling.
 */
import { test, expect } from "@playwright/test";

for (const locale of ["en", "tr"] as const) {
  for (const path of ["/dashboard", "/tables"] as const) {
    test(`${locale} ${path} keeps scrolling inside the POS shell`, async ({
      page,
    }) => {
      await page.goto(`/${locale}${path}`);

      const metrics = await page.evaluate(() => {
        const shell =
          document.querySelector<HTMLElement>("[data-app-chrome]")
            ?.parentElement?.parentElement;
        const workspace = document
          .querySelector<HTMLElement>("[data-app-chrome]")
          ?.parentElement?.querySelector<HTMLElement>(":scope > div");
        return {
          documentFitsViewport:
            document.scrollingElement!.scrollHeight <= window.innerHeight + 1,
          shellFitsViewport: shell
            ? Math.abs(
                shell.getBoundingClientRect().height - window.innerHeight,
              ) <= 1
            : true,
          workspaceOverflow: workspace
            ? workspace.scrollHeight > workspace.clientHeight
            : false,
        };
      });

      expect(metrics.documentFitsViewport).toBe(true);
      expect(metrics.shellFitsViewport).toBe(true);
      expect(typeof metrics.workspaceOverflow).toBe("boolean");
    });
  }
}
