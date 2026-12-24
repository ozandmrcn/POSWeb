/*
 * Fiscal records and e-Documents are announced but not available (owner
 * decision 2026-12-24): the setting is locked off and an older cookie cannot
 * switch it on. The hooks keep their own MSW tests (tests/unit/features/invoices).
 */
import { expect, test } from "@playwright/test";
import { floorDevice, signInToFloor } from "./helpers";
import { expectNoHorizontalOverflow } from "./overflow";

for (const [locale, label, soon] of [
  ["en", "Fiscal records and e-documents", "Coming soon"],
  ["tr", "Mali kayıt ve E-belge", "Çok yakında"],
] as const)
  test(`${locale} settings announce the fiscal tools as coming soon`, async ({
    page,
    request,
    context,
    baseURL,
  }, testInfo) => {
    const key = `fiscal-${locale}-${testInfo.project.name}-${testInfo.retry}`;
    const bill = await (await floorDevice(request, key)).order(1, 1);
    expect(bill.id).toBeTruthy();
    await context.addCookies([
      {
        name: "pos_launcher_apps",
        value: "fiscalDocuments=1",
        url: baseURL!,
      },
    ]);
    await signInToFloor(page, "cashier", key);
    await page.goto(`/${locale}/settings`);
    const setting = page.getByRole("button", { name: label });
    await expect(setting).toContainText(soon);
    await expect(setting).toBeDisabled();
    await expect(setting).toHaveAttribute("aria-pressed", "false");
    await setting.scrollIntoViewIfNeeded();
    await expectNoHorizontalOverflow(page);
    await testInfo.attach("setting", { body: await page.screenshot() });

    // The same promise in the menu of a table.
    await page.goto(`/${locale}/tables`);
    await page
      .getByRole("button", { name: /^Table 1 (options|seçenekleri)/ })
      .click();
    const tile = page.locator('[data-table-action="eInvoice"]');
    await expect(tile).toContainText(soon);
    await expect(tile).toBeDisabled();
    await tile.scrollIntoViewIfNeeded();
    await expectNoHorizontalOverflow(page);
    await testInfo.attach("menu", { body: await page.screenshot() });
  });
