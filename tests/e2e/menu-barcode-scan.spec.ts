/*
 * Menu product editor: the camera scanner opens on top of the editor dialog,
 * stays reachable there, and closing it returns to the editor. Decoding needs a
 * real camera and is covered by the unit tests.
 */
import { expect, test } from "@playwright/test";
import en from "../../messages/en.json" with { type: "json" };
import tr from "../../messages/tr.json" with { type: "json" };
import { signInToFloor } from "./helpers";
import { expectNoHorizontalOverflow } from "./overflow";

for (const [locale, copy] of [
  ["en", en],
  ["tr", tr],
] as const) {
  test(`${locale} scans a barcode from the product editor`, async ({
    page,
  }) => {
    await signInToFloor(page, "owner", `menu-scan-${locale}`);
    await page.goto(`/${locale}/menu`);
    await page
      .getByRole("button", {
        name: copy.MenuPage.editProduct,
      })
      .filter({ visible: true })
      .last()
      .click();

    const editor = page.getByRole("dialog", {
      name: copy.MenuPage.editTitle,
      exact: true,
    });
    const scan = page.getByRole("button", { name: copy.MenuPage.scanBarcode });
    await scan.scrollIntoViewIfNeeded();
    const box = await scan.boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);
    await scan.click();

    const scanner = page.getByRole("dialog", {
      name: copy.BillsPage.cameraTitle,
    });
    await expect(scanner).toBeInViewport({ ratio: 1 });
    await expectNoHorizontalOverflow(page);
    await page.screenshot({
      path: test.info().outputPath("scanner.png"),
    });

    // Escape closes only the scanner, not the editor below it.
    await page.keyboard.press("Escape");
    await expect(scanner).toHaveCount(0);
    await expect(editor).toBeVisible();

    await scan.click();
    await scanner
      .getByRole("button", { name: copy.BillsPage.cameraClose })
      .click();
    await expect(scanner).toHaveCount(0);
    await expect(editor).toBeVisible();
    await scan.scrollIntoViewIfNeeded();
    await page.screenshot({ path: test.info().outputPath("editor.png") });
  });
}
