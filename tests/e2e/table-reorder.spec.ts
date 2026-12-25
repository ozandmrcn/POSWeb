/*
 * Table reordering against the mock backend (Web PLAN 21.3): the owner moves a
 * table with the keyboard controls, the new order survives a reload, cancelling
 * keeps the API order, and a 409 shows the conflict banner. The mock floor
 * implements PUT /v1/tables/order and sorts the list by sortOrder.
 * Written, not run (owner test session).
 */
import { expect, test, type Page } from "@playwright/test";
import { signInToFloor } from "./helpers";
import { expectNoHorizontalOverflow } from "./overflow";

const COPY = {
  en: {
    heading: /Tables/i,
    editOrder: "Edit order",
    saveOrder: "Save order",
    cancel: "Cancel",
    moveDown: "Move Table 1 right",
    moveUp: "Move Table 1 left",
    conflict: /changed on another device/,
    original: ["Table 1", "Table 2", "Table 20", "Terrace corner 4"],
    moved: ["Table 2", "Table 1", "Table 20", "Terrace corner 4"],
  },
} as const;

const useTheme = (page: Page) =>
  page.addInitScript(() => {
    document.cookie = "theme=dark; Path=/; Max-Age=31536000; SameSite=Lax";
  });

const tableNames = (page: Page) =>
  page
    .locator("article h3")
    .evaluateAll((nodes) => nodes.map((node) => node.textContent ?? ""));

test("en owner reorders with the keyboard and the order persists", async ({
  page,
}, testInfo) => {
  const key = `reorder-${testInfo.project.name}-${testInfo.retry}`;
  await useTheme(page);
  await signInToFloor(page, "owner", key);
  await page.goto("/en/tables");
  await expect(
    page.getByRole("heading", { name: COPY.en.heading }),
  ).toBeVisible();
  expect(await tableNames(page)).toEqual(COPY.en.original);

  await page.getByRole("button", { name: COPY.en.editOrder }).click();
  await expect(
    page.getByRole("button", { name: COPY.en.moveDown }),
  ).toBeVisible();
  await page.getByRole("button", { name: COPY.en.moveDown }).click();
  await expect(
    page.getByRole("button", { name: COPY.en.moveUp }),
  ).toBeEnabled();
  await page.getByRole("button", { name: COPY.en.saveOrder }).click();

  await expect(
    page.getByRole("button", { name: COPY.en.saveOrder }),
  ).toBeHidden();
  expect(await tableNames(page)).toEqual(COPY.en.moved);

  await page.reload();
  await expect(
    page.getByRole("button", { name: COPY.en.editOrder }),
  ).toBeVisible();
  expect(await tableNames(page)).toEqual(COPY.en.moved);
});

test("en cancel keeps the API order and a 409 shows the conflict banner", async ({
  page,
}, testInfo) => {
  const key = `reorder-cancel-${testInfo.project.name}-${testInfo.retry}`;
  await useTheme(page);
  await signInToFloor(page, "owner", key);
  await page.goto("/en/tables");
  await expect(
    page.getByRole("heading", { name: COPY.en.heading }),
  ).toBeVisible();

  await page.getByRole("button", { name: COPY.en.editOrder }).click();
  await page.getByRole("button", { name: COPY.en.moveDown }).click();
  await page.getByRole("button", { name: COPY.en.cancel }).click();
  expect(await tableNames(page)).toEqual(COPY.en.original);

  await page.route("**/v1/tables/order", (route) =>
    route.fulfill({
      status: 409,
      contentType: "application/json",
      body: JSON.stringify({
        error: { code: "CONFLICT", message: "The table order changed." },
      }),
    }),
  );
  await page.getByRole("button", { name: COPY.en.editOrder }).click();
  await page.getByRole("button", { name: COPY.en.moveDown }).click();
  await page.getByRole("button", { name: COPY.en.saveOrder }).click();
  await expect(page.getByText(COPY.en.conflict)).toBeVisible();
});

test("en a table is dragged onto another one's place", async ({
  page,
}, testInfo) => {
  const key = `reorder-drag-${testInfo.project.name}-${testInfo.retry}`;
  await signInToFloor(page, "owner", key);
  await page.goto("/en/tables");
  await page.getByRole("button", { name: COPY.en.editOrder }).click();

  await page.getByRole("button", { name: "Drag Table 1" }).hover();
  await page.mouse.down();
  await page.getByText("Table 2", { exact: true }).hover();
  await page.mouse.up();
  await page.getByRole("button", { name: COPY.en.saveOrder }).click();

  await expect(
    page.getByRole("button", { name: COPY.en.editOrder }),
  ).toBeVisible();
  expect(await tableNames(page)).toEqual(COPY.en.moved);
});

test("en the down arrow moves a table one row", async ({ page }, testInfo) => {
  const key = `reorder-row-${testInfo.project.name}-${testInfo.retry}`;
  await signInToFloor(page, "owner", key);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/en/tables");
  await page.getByRole("button", { name: COPY.en.editOrder }).click();
  await expect(page.getByText("You are in edit mode")).toBeVisible();

  // Two columns on a phone: one row down is two places later.
  await page.getByRole("button", { name: "Move Table 1 down" }).click();
  await expect(page.locator("[data-tile-name]").nth(2)).toHaveText("Table 1");
});

test("en reorder mode fits the mandatory viewports", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "phone-320", "Sets every size itself.");
  await useTheme(page);
  await signInToFloor(page, "owner", `reorder-fit-${testInfo.retry}`);

  for (const [width, height] of [
    [320, 568],
    [360, 640],
    [390, 844],
    [768, 1024],
    [1024, 768],
    [1280, 800],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/en/tables");
    await page.getByRole("button", { name: COPY.en.editOrder }).click();
    await expect(
      page.getByRole("button", { name: COPY.en.moveDown }),
    ).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await page.getByRole("button", { name: COPY.en.cancel }).click();
  }
});
