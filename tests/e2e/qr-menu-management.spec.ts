/*
 * Named QR menu management (Web PLAN 13.11).
 *
 * The mock backend returns an inline PNG so this checks the zero-storage path
 * as well as owner creation, product selection, rename and public link UI.
 */
import { expect, test } from "@playwright/test";

test("owner creates and edits a QR menu with a selected product", async ({
  page,
}) => {
  const menuName = `Summer menu ${page.viewportSize()?.width ?? "test"}`;
  const renamedMenu = `Summer drinks ${page.viewportSize()?.width ?? "test"}`;
  await page.goto("/en/login");
  await page.getByLabel("Email").fill("realtime@demo.cafe");
  await page.getByRole("textbox", { name: "Password" }).fill("Demo!2345");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/en/dashboard");
  await page.goto("/en/qr-menus");

  await page.getByRole("button", { name: "Create menu" }).click();
  await page.getByLabel("Menu name").fill(menuName);
  await page.getByLabel("QR coffee").check();
  await page.getByRole("button", { name: "Save menu" }).click();

  const menuCard = page.getByRole("article").filter({ hasText: menuName });
  await expect(menuCard.getByRole("heading", { name: menuName })).toBeVisible();
  await expect(menuCard.getByAltText(`QR code for ${menuName}`)).toBeVisible();
  await expect(menuCard.getByText("1 product")).toBeVisible();
  await expect(menuCard.getByRole("link", { name: "/qr-menu/" })).toBeVisible();

  await menuCard.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("Menu name").fill(renamedMenu);
  await page.getByRole("button", { name: "Save menu" }).click();
  await expect(page.getByRole("heading", { name: renamedMenu })).toBeVisible();
});

test("in-app preview link opens the live menu at the current origin", async ({
  page,
  context,
}) => {
  const menuName = `Preview menu ${page.viewportSize()?.width ?? "test"}`;
  await page.goto("/en/login");
  await page.getByLabel("Email").fill("realtime@demo.cafe");
  await page.getByRole("textbox", { name: "Password" }).fill("Demo!2345");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/en/dashboard");
  await page.goto("/en/qr-menus");

  await page.getByRole("button", { name: "Create menu" }).click();
  await page.getByLabel("Menu name").fill(menuName);
  await page.getByLabel("QR coffee").check();
  await page.getByRole("button", { name: "Save menu" }).click();

  const menuCard = page.getByRole("article").filter({ hasText: menuName });
  await expect(menuCard.getByRole("heading", { name: menuName })).toBeVisible();

  const menuPath = (await menuCard
    .getByRole("link", { name: /^\/qr-menu\// })
    .textContent())!.trim();
  expect(menuPath).toMatch(/^\/qr-menu\/qr-menu-e2e-\d+$/);

  const origin = await page.evaluate(() => window.location.origin);
  const [previewPage] = await Promise.all([
    context.waitForEvent("page"),
    menuCard.getByRole("link", { name: "Show to customer" }).click(),
  ]);
  await expect(previewPage).toHaveURL(`${origin}/en${menuPath}`);
  await previewPage.close();
});
