/*
 * Table areas against the mock backend (Web PLAN 18.6): managing them in the
 * settings, the tabs of the floor, serving from a tab, permissions, and the
 * area on the kitchen ticket and in the activity log.
 *
 * English runs in the dark theme and Turkish in the light one.
 */
import { expect, test, type Page } from "@playwright/test";
import { floorDevice, floorTable, signInToFloor } from "./helpers";
import { expectNoHorizontalOverflow } from "./overflow";

const COPY = {
  en: {
    theme: "dark",
    title: "Areas",
    all: /^All, /,
    name: "Area name",
    add: "Add area",
    tables: (area: string) => `Choose the tables of ${area}`,
    handle: (area: string) => `Drag ${area}`,
    remove: (area: string) => `Delete ${area}`,
    confirm: "Delete area",
    save: "Save",
    manage: "Manage areas",
    addTea: /^Add Turkish tea/,
    saved: "Order saved.",
    back: "Back to tables",
    actions: "Table actions",
    cash: "Cash",
    payClose: "Pay & close",
    free: (table: string) => `${table}, Free`,
    send: "Send to kitchen",
    print: "Print ticket",
  },
  tr: {
    theme: "light",
    title: "Salonlar",
    all: /^Tümü, /,
    name: "Salon adı",
    add: "Salon ekle",
    tables: (area: string) => `${area} salonunun masalarını seç`,
    handle: (area: string) => `${area}: sürükle`,
    remove: (area: string) => `${area} salonunu sil`,
    confirm: "Salonu sil",
    save: "Kaydet",
    manage: "Salonları yönet",
    addTea: /^Turkish tea ekle/,
    saved: "Sipariş kaydedildi.",
    back: "Masalara dön",
    actions: "Masa işlemleri",
    cash: "Nakit",
    payClose: "Öde ve kapat",
    free: (table: string) => `${table}, Boş`,
    send: "Marşla",
    print: "Hazırlık fişini yazdır",
  },
} as const;
type Locale = keyof typeof COPY;

/** AGENTS.md "Mandatory verification viewports". */
const VIEWPORTS = [
  [320, 568],
  [360, 640],
  [375, 667],
  [390, 844],
  [430, 932],
  [768, 1024],
  [820, 1180],
  [1024, 768],
  [1180, 820],
  [1280, 800],
  [1440, 900],
] as const;

async function useTheme(page: Page, locale: Locale) {
  await page.addInitScript((theme) => {
    document.cookie = `theme=${theme}; Path=/; Max-Age=31536000; SameSite=Lax`;
  }, COPY[locale].theme);
}

const expectTheme = (page: Page, locale: Locale) =>
  expect(page.locator("html")).toHaveClass(
    COPY[locale].theme === "dark" ? /(^|\s)dark(\s|$)/ : /^(?!.*\bdark\b)/,
  );

const smallButtons = (page: Page, scope: string) =>
  page.locator(`${scope} button:visible`).evaluateAll(
    (buttons) =>
      buttons.filter((button) => {
        const box = button.getBoundingClientRect();
        return box.width < 44 || box.height < 44;
      }).length,
  );

const waitForArea = (page: Page, path: string, areaId: string) =>
  page.waitForURL(
    (url) => url.pathname === path && url.searchParams.get("area") === areaId,
  );

for (const locale of ["en", "tr"] as const) {
  const copy = COPY[locale];

  test(`${locale} areas are created, ordered, filled and deleted`, async ({
    page,
  }, testInfo) => {
    const key = `areas-manage-${locale}-${testInfo.project.name}-${testInfo.retry}`;
    await useTheme(page, locale);
    await signInToFloor(page, "owner", key);

    // Without areas the floor is one list under "All".
    await page.goto(`/${locale}/tables`);
    const tabs = page.getByRole("tab");
    await expect(tabs).toHaveCount(1);
    await expect(page.getByRole("tab", { name: copy.all })).toBeVisible();
    await expect(page.locator("[data-table-card]")).toHaveCount(4);
    await expect(page.locator("[data-table-area]")).toHaveCount(0);
    await expectTheme(page, locale);

    await page.getByRole("button", { name: copy.manage }).click();
    await page.waitForURL(`**/${locale}/settings#areas`);
    const rows = page.locator("[data-area-row]");
    for (const [index, name] of ["Teras", "Bahçe"].entries()) {
      await page.getByLabel(copy.name, { exact: true }).fill(name);
      await page.getByRole("button", { name: copy.add }).click();
      await expect(rows).toHaveCount(index + 1);
    }
    await page
      .getByRole("button", { name: copy.handle("Teras") })
      .press("ArrowDown");
    await expect(rows.nth(0)).toContainText("Bahçe");
    await expect(rows.nth(1)).toContainText("Teras");
    await expectNoHorizontalOverflow(page);
    expect(await smallButtons(page, "#areas")).toBe(0);

    const dialog = page.getByRole("dialog");
    const fill = async (area: string, tables: RegExp[]) => {
      await page
        .getByRole("button", { name: copy.tables(area), exact: true })
        .click();
      for (const table of tables)
        await dialog.getByRole("checkbox", { name: table }).check();
      await expectNoHorizontalOverflow(page);
      await dialog
        .getByRole("button", { name: copy.save, exact: true })
        .click();
      await expect(dialog).toHaveCount(0);
    };
    await fill("Teras", [/^Table 1\b/, /^Table 2\b/]);

    // Two tables are still without an area, so "All" stays first.
    await page.goto(`/${locale}/tables`);
    await expect(tabs).toHaveCount(3);
    await expect(tabs.nth(0)).toHaveAccessibleName(copy.all);
    await expect(tabs.nth(0)).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("[data-table-area]")).toHaveCount(4);
    await expectNoHorizontalOverflow(page);

    await page.goto(`/${locale}/settings`);
    await fill("Bahçe", [/^Table 20\b/, /^Terrace corner 4\b/]);
    await page.goto(`/${locale}/tables`);
    await expect(tabs).toHaveCount(2);
    await expect(tabs.nth(0)).toHaveAccessibleName(/^Bahçe, 2 /);
    await expect(tabs.nth(0)).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("[data-table-card]")).toHaveCount(2);
    await expectNoHorizontalOverflow(page);

    // Deleting an area keeps its tables and brings "All" back.
    await page.goto(`/${locale}/settings`);
    await page.getByRole("button", { name: copy.remove("Teras") }).click();
    await dialog.getByRole("button", { name: copy.confirm }).click();
    await expect(rows).toHaveCount(1);
    await page.goto(`/${locale}/tables`);
    await expect(tabs).toHaveCount(2);
    await expect(tabs.nth(0)).toHaveAccessibleName(copy.all);
    await expect(page.locator("[data-table-card]")).toHaveCount(4);
  });

  test(`${locale} an order and its payment return to the area`, async ({
    page,
    request,
  }, testInfo) => {
    const key = `areas-serve-${locale}-${testInfo.project.name}-${testInfo.retry}`;
    const device = await floorDevice(request, key);
    await device.area("Teras", [1, 2]);
    const garden = await device.area("Bahçe", [3, 4]);
    await useTheme(page, locale);
    await signInToFloor(page, "cashier", key);

    const floorPath = `/${locale}/tables`;
    const orderPath = `${floorPath}/${floorTable(key, 3)}/order`;
    const gardenTab = page.getByRole("tab", { name: /^Bahçe, / });
    await page.goto(floorPath);
    await gardenTab.click();
    await waitForArea(page, floorPath, garden);
    await page.getByRole("button", { name: copy.free("Table 20") }).click();
    await waitForArea(page, orderPath, garden);
    await page.getByRole("button", { name: copy.addTea }).click();
    await page.getByRole("button", { name: copy.save, exact: true }).click();
    await expect(page.getByText(copy.saved)).toBeVisible();

    await page.getByRole("button", { name: copy.back }).click();
    await waitForArea(page, floorPath, garden);
    await expect(gardenTab).toHaveAttribute("aria-selected", "true");
    await page.getByRole("button", { name: /^Table 20, / }).click();
    await waitForArea(page, orderPath, garden);
    await page.getByRole("button", { name: copy.actions }).click();
    await page.locator('[data-table-action="pay"]').click();
    await waitForArea(page, orderPath.replace(/order$/, "pay"), garden);
    await page.getByRole("button", { name: copy.cash }).click();
    await page.getByRole("button", { name: copy.payClose }).click();
    await waitForArea(page, floorPath, garden);
    await expect(gardenTab).toHaveAttribute("aria-selected", "true");
    await expect(
      page.getByRole("button", { name: copy.free("Table 20") }),
    ).toBeVisible();
    await expectNoHorizontalOverflow(page);
  });

  test(`${locale} the kitchen ticket names the area of every linked table`, async ({
    page,
    request,
  }, testInfo) => {
    const key = `areas-ticket-${locale}-${testInfo.project.name}-${testInfo.retry}`;
    const device = await floorDevice(request, key);
    await device.area("Teras", [1]);
    await device.area("Bahçe", [2]);
    await device.link([1, 2], [await device.order(1, 2)]);
    await page.addInitScript(() => {
      window.print = () => {};
    });
    await signInToFloor(page, "waiter", key);
    await page.goto(`/${locale}/tables/${floorTable(key, 1)}/order`);
    await page.getByRole("button", { name: copy.actions }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: copy.send }).click();
    await dialog.getByRole("button", { name: copy.print }).click();
    await expect(page.locator(".receipt-print-text")).toContainText(
      "Teras · Table 1 + Bahçe · Table 2",
    );
    await expectNoHorizontalOverflow(page);
  });
}

test("the activity log keeps the area names of its moment", async ({
  page,
  request,
}, testInfo) => {
  const key = `areas-log-${testInfo.project.name}-${testInfo.retry}`;
  const device = await floorDevice(request, key);
  const terrace = await device.area("Teras", [1, 3]);
  await device.area("Bahçe", [2]);
  const source = await device.order(1, 1);
  await device.transfer(source, await device.order(2, 1));
  await device.link([3, 4], []);
  await device.renameArea(terrace, "Roof");

  await signInToFloor(page, "cashier", key);
  await page.goto("/en/reports/table-activity");
  const rows = page.locator("[data-table-activity]");
  await expect(rows).toHaveCount(2);
  // Tables without an area come first.
  await expect(rows.nth(0)).toContainText(
    "Terrace corner 4 + Teras · Table 20",
  );
  await expect(rows.nth(1)).toContainText("Teras · Table 1 → Bahçe · Table 2");
  // The filter chooses a table of today, so it has the new name.
  await expect(
    page.getByRole("combobox", { name: "Table", exact: true }),
  ).toContainText("Roof · Table 1");
  await expectNoHorizontalOverflow(page);
});

test("only users with the permissions manage areas", async ({
  page,
  request,
}, testInfo) => {
  const key = `areas-roles-${testInfo.project.name}-${testInfo.retry}`;
  const device = await floorDevice(request, key);
  await device.area("Teras", [1]);
  const manage = page.getByRole("button", { name: "Manage areas" });

  // Everybody serves from the tabs.
  for (const role of ["waiter", "cashier"] as const) {
    await signInToFloor(page, role, key);
    await page.goto("/en/tables");
    await expect(page.getByRole("tab")).toHaveCount(2);
    await expect(manage).toHaveCount(0);
  }
  await page.goto("/en/settings");
  await expect(page.locator("[data-local-settings]")).toBeVisible();
  await expect(page.locator("#areas")).toHaveCount(0);

  await signInToFloor(page, "areas", key);
  await page.goto("/en/tables");
  await manage.click();
  await page.getByLabel("Area name", { exact: true }).fill("Hall");
  await page.getByRole("button", { name: "Add area" }).click();
  await expect(page.locator("[data-area-row]")).toHaveCount(2);
});

test("floor and settings fit every mandatory viewport", async ({
  page,
  request,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "phone-320",
    "Sets every size itself; one project is enough.",
  );
  const key = `areas-fit-${testInfo.retry}`;
  const device = await floorDevice(request, key);
  await device.area("Üst kat sigara içilmeyen aile salonu", [1]);
  for (const name of ["Teras", "Bahçe", "Bahçe", "Giriş", "Kış bahçesi"])
    await device.area(name, []);
  await useTheme(page, "tr");
  await signInToFloor(page, "owner", key);

  for (const [path, ready, scope] of [
    ["/tr/tables", "[role=tab]", "[role=tablist]"],
    ["/tr/settings", "[data-area-row]", "#areas"],
  ] as const) {
    await page.goto(path);
    await expect(page.locator(ready).first()).toBeVisible();
    for (const [width, height] of VIEWPORTS) {
      await page.setViewportSize({ width, height });
      await expectNoHorizontalOverflow(page);
    }
    expect(await smallButtons(page, scope)).toBe(0);
  }
});
