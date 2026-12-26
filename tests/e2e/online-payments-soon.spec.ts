/* The money screen is announced, not usable, on every viewport. */
import { expect, test } from "@playwright/test";
import { signInToFloor } from "./helpers";
import { expectNoHorizontalOverflow } from "./overflow";

for (const [locale, soon] of [
  ["en", "Coming soon"],
  ["tr", "Pek yakında"],
] as const) {
  test(`${locale} balances are coming soon`, async ({ page }, testInfo) => {
    await signInToFloor(
      page,
      "owner",
      `soon-${locale}-${testInfo.project.name}-${testInfo.retry}`,
    );
    await page.goto(`/${locale}/balances`);
    await expect(page.getByText(soon, { exact: true })).toBeVisible();
    await expectNoHorizontalOverflow(page);
  });
}
