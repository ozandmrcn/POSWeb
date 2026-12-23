/*
 * "Transfer bill" against the mock backend, from the floor and from the order
 * screen: the confirmation, the freed table and the combined total.
 */
import { expect, test } from "@playwright/test";
import { floorDevice, floorTable, signInToFloor } from "./helpers";
import { expectNoHorizontalOverflow } from "./overflow";

const COPY = {
  en: {
    options: "Table 1 options",
    actions: "Table actions",
    transfer: "Transfer bill",
    next: "Continue",
    free: "Table 1, Free",
    occupied: /^Table 20, Occupied, .*156\.00/,
  },
  tr: {
    options: "Table 1 seçenekleri",
    actions: "Masa işlemleri",
    transfer: "Adisyon aktar",
    next: "Devam et",
    free: "Table 1, Boş",
    occupied: /^Table 20, Dolu, .*156,00/,
  },
} as const;

for (const locale of ["en", "tr"] as const)
  for (const from of ["floor", "order"] as const)
    test(`${locale} transfers a bill from the ${from}`, async ({
      page,
      request,
    }, testInfo) => {
      const copy = COPY[locale];
      const key = `transfer-${from}-${locale}-${testInfo.project.name}-${testInfo.retry}`;
      const device = await floorDevice(request, key);
      await device.order(1, 1);
      await device.order(3, 2);

      await signInToFloor(page, locale, "cashier", key);
      if (from === "floor") {
        await page.goto(`/${locale}/tables`);
        await page.getByRole("button", { name: copy.options }).click();
      } else {
        await page.goto(`/${locale}/tables/${floorTable(key, 1)}/order`);
        await page.getByRole("button", { name: copy.actions }).click();
      }
      const dialog = page.getByRole("dialog");
      await dialog.getByRole("button", { name: copy.transfer }).click();
      // Only occupied tables are offered, next to the empty choice.
      await expect(dialog.getByRole("option")).toHaveCount(2);
      await dialog.getByRole("combobox").selectOption({ index: 1 });
      await dialog.getByRole("button", { name: copy.next }).click();
      await expect(dialog).toContainText(/Table 1 .*52[.,]00.*Table 20/);
      await expectNoHorizontalOverflow(page);
      await dialog.getByRole("button", { name: copy.transfer }).click();

      await page.waitForURL(`**/${locale}/tables`);
      await expect(page.getByRole("button", { name: copy.free })).toBeVisible();
      await expect(
        page.getByRole("button", { name: copy.occupied }),
      ).toBeVisible();
    });
