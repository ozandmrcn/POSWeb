/*
 * Shareable codes against the mock backend (Web PLAN 27.4): exporting a table
 * code, pasting it into "Add table" with a preview, importing it, and
 * rejecting a code of the wrong kind. English runs in the dark theme.
 */
import { expect, test, type Page } from "@playwright/test";
import { signInToFloor } from "./helpers";
import { expectNoHorizontalOverflow } from "./overflow";

const COPY = {
  en: {
    theme: "dark",
    copy: "Copy code",
    paste: "Paste code",
    pasteDialog: "Paste code",
    code: "Share code",
    preview: "Preview",
    import: "Import",
    cancel: "Cancel",
    created: /2 to add/,
    table1: /Table 1/,
    previewError: /This code is for another list\./,
  },
} as const;

const VIEWPORTS = [
  [320, 568],
  [390, 844],
  [768, 1024],
  [1280, 800],
] as const;

const useTheme = (page: Page, theme: string) =>
  page.addInitScript((t) => {
    document.cookie = `theme=${t}; Path=/; Max-Age=31536000; SameSite=Lax`;
  }, theme);

test("en export, preview and import a table code", async ({
  page,
}, testInfo) => {
  await useTheme(page, COPY.en.theme);
  await signInToFloor(
    page,
    "owner",
    `share-${testInfo.project.name}-${testInfo.retry}`,
  );

  await page.goto("/en/tables");
  await expect(page.getByRole("button", { name: COPY.en.copy })).toBeVisible();

  // Export shows the generated code in a read-only field.
  await page.getByRole("button", { name: COPY.en.copy }).click();
  const codeField = page.getByLabel(COPY.en.code);
  await expect(codeField).toBeVisible();
  const code = (await codeField.inputValue()).trim();
  expect(code).toMatch(/^tables-v1-/);

  // Paste it into the import dialog and preview.
  await page.getByRole("button", { name: COPY.en.paste }).click();
  const dialog = page.getByRole("dialog", { name: COPY.en.pasteDialog });
  await expect(dialog).toBeVisible();
  await dialog.getByPlaceholder(/Paste the code here/).fill(code);
  await dialog.getByRole("button", { name: COPY.en.preview }).click();
  await expect(dialog.getByText(COPY.en.created)).toBeVisible();
  await expect(dialog.getByText(COPY.en.table1)).toBeVisible();

  // Importing writes the tables and closes the dialog.
  await dialog.getByRole("button", { name: COPY.en.import }).click();
  await expect(dialog).toHaveCount(0);

  // The floor still renders without overflow on every viewport.
  for (const [width, height] of VIEWPORTS) {
    await page.setViewportSize({ width, height });
    await expectNoHorizontalOverflow(page);
  }
});

test("en a wrong-prefix code is rejected on preview", async ({
  page,
}, testInfo) => {
  await useTheme(page, COPY.en.theme);
  await signInToFloor(
    page,
    "owner",
    `share-bad-${testInfo.project.name}-${testInfo.retry}`,
  );

  await page.goto("/en/tables");
  await page.getByRole("button", { name: COPY.en.paste }).click();
  const dialog = page.getByRole("dialog", { name: COPY.en.pasteDialog });
  await dialog
    .getByPlaceholder(/Paste the code here/)
    .fill("categories-v1-EXPORT");
  await dialog.getByRole("button", { name: COPY.en.preview }).click();
  await expect(dialog.getByText(COPY.en.previewError)).toBeVisible();
  // Import stays disabled until a preview exists.
  await expect(
    dialog.getByRole("button", { name: COPY.en.import }),
  ).toBeDisabled();
});

test("share-code controls fit the mandatory viewports", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "phone-320", "Sets every size itself.");
  await useTheme(page, COPY.en.theme);
  await signInToFloor(page, "owner", `share-fit-${testInfo.retry}`);

  for (const path of ["/en/tables", "/en/menu", "/en/settings"]) {
    await page.goto(path);
    for (const [width, height] of VIEWPORTS) {
      await page.setViewportSize({ width, height });
      await expectNoHorizontalOverflow(page);
    }
  }
});
