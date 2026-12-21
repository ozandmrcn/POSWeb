import { test } from "@playwright/test";
import { expectNoHorizontalOverflow } from "./overflow";

const pages = [
  "/en",
  "/en/admin/design/tokens",
  "/en/admin/design/components",
  "/tr",
  "/tr/admin/design/tokens",
  "/tr/admin/design/components",
];

for (const path of pages) {
  test(`${path} has no horizontal overflow`, async ({ page }) => {
    await page.goto(path);
    await expectNoHorizontalOverflow(page);
  });
}
