/*
 * The loading tile must appear in the middle of the screen, not at the top of
 * the page's scroll area. Each case holds the backend reads of one screen so
 * its loader stays visible long enough to be measured.
 */
import { expect, test, type Locator } from "@playwright/test";
import { signIn } from "./helpers";
import { expectNoHorizontalOverflow } from "./overflow";

/* How far the middle of the tile and its label is from the screen's middle. */
async function offsetFromCentre(loader: Locator) {
  return loader.locator("> div").evaluate((element) => {
    const box = element.getBoundingClientRect();
    return {
      x: Math.round(
        Math.abs(
          box.x + box.width / 2 - document.documentElement.clientWidth / 2,
        ),
      ),
      y: Math.round(Math.abs(box.y + box.height / 2 - window.innerHeight / 2)),
    };
  });
}

const SCREENS = [
  { locale: "tr", path: "/tables", api: "**/v1/tables?**", label: "Salon" },
  { locale: "en", path: "/menu", api: "**/v1/categories?**", label: "Loading" },
  {
    locale: "en",
    path: "/analytics",
    api: "**/v1/reports/**",
    label: "report",
  },
] as const;

for (const { locale, path, api, label } of SCREENS)
  test(`the ${path} loader is in the middle of the screen`, async ({
    page,
  }) => {
    await signIn(page);
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    await page.route(api, async (route) => {
      await held;
      await route.continue();
    });

    await page.goto(`/${locale}${path}`);
    // The page's own loader inside the shell, not the route guard before it.
    const loader = page
      .locator('#main-content [data-pos-os-loader="screen"]')
      .filter({ hasText: new RegExp(label, "i") });
    await expect(loader).toBeVisible();
    const offset = await offsetFromCentre(loader);
    expect(offset.x).toBeLessThanOrEqual(1);
    expect(offset.y).toBeLessThanOrEqual(1);
    await expectNoHorizontalOverflow(page);

    // The loader covers the screen but must not block leaving it.
    await page
      .locator('[data-os-dock="true"] a[href$="/dashboard"]')
      .click({ trial: true });

    release();
    await expect(loader).toHaveCount(0);
  });
