/* The table activity log under Reports, filled by a real transfer. */
import { expect, test } from "@playwright/test";
import { floorDevice, floorTable, signInToFloor } from "./helpers";
import { expectNoHorizontalOverflow } from "./overflow";

const COPY = {
  en: {
    tab: "Table activity",
    transferred: "Bill transferred",
    linked: "Tables merged",
    table: "Table",
  },
  tr: {
    tab: "Masa hareketleri",
    transferred: "Adisyon aktarıldı",
    linked: "Masalar birleştirildi",
    table: "Masa",
  },
} as const;

for (const locale of ["en", "tr"] as const)
  test(`${locale} table activity lists and filters`, async ({
    page,
    request,
  }, testInfo) => {
    const copy = COPY[locale];
    const key = `activity-${locale}-${testInfo.project.name}-${testInfo.retry}`;
    const device = await floorDevice(request, key);
    const [source, target] = [
      await device.order(1, 1),
      await device.order(2, 1),
    ];
    await device.transfer(source, target);
    await device.link([3, 4], []);

    await signInToFloor(page, "cashier", key);
    await page.goto(`/${locale}/reports`);
    await page.getByRole("link", { name: copy.tab }).click();
    await page.waitForURL(`**/${locale}/reports/table-activity`);
    const rows = page.locator("[data-table-activity]");
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0)).toContainText(copy.linked);
    await expect(rows.nth(0)).toContainText("Table 20 + Terrace corner 4");
    await expect(rows.nth(1)).toContainText(copy.transferred);
    await expect(rows.nth(1)).toContainText("Table 1 → Table 2");
    await expectNoHorizontalOverflow(page);

    await page
      .getByRole("combobox", { name: copy.table, exact: true })
      .selectOption(floorTable(key, 1));
    await expect(rows).toHaveCount(1);

    // Turkish dates are day first whatever language the browser itself uses.
    if (locale === "tr") {
      // By role: a hidden date field of another screen carries the same label.
      const from = page.getByRole("textbox", {
        name: "Başlangıç",
        exact: true,
      });
      await from.pressSequentially("01022026");
      await expect(from).toHaveValue("01.02.2026");
      await expect(rows).toHaveCount(1);
      await expect(
        page.getByRole("button", { name: "Takvimden seç: Başlangıç" }),
      ).toBeVisible();
      await expectNoHorizontalOverflow(page);
      await page.screenshot({ path: testInfo.outputPath("dates.png") });
    }
  });

test("a waiter cannot open table activity", async ({ page }, testInfo) => {
  const key = `activity-waiter-${testInfo.project.name}-${testInfo.retry}`;
  await signInToFloor(page, "waiter", key);
  await page.goto("/en/reports/table-activity");
  await page.waitForURL("**/en/dashboard");
});
