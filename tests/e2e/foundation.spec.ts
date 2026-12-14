import { test } from "@playwright/test";
import { expectNoHorizontalOverflow } from "./overflow";

const pages = [
  "/en",
  "/en/tokens",
  "/en/components",
  "/tr",
  "/tr/tokens",
  "/tr/components",
];

for (const path of pages) {
  test(`${path} has no horizontal overflow`, async ({ page }) => {
    await page.goto(path);
    await expectNoHorizontalOverflow(page);
  });
}
