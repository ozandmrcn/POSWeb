/* Public QR menu flow (Web PLAN 13.12). */
import { expect, test } from "@playwright/test";

test("locale-less QR links redirect and render the live menu", async ({
  page,
}) => {
  await page.goto("/qr-menu/public-1");
  await expect(page).toHaveURL(/\/en\/qr-menu\/public-1$/);
  await expect(page.getByRole("heading", { name: "Guest menu" })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Live coffee" }),
  ).toBeVisible();
  await expect(page.getByText(/12\.50/)).toBeVisible();

  await page.goto("/tr/qr-menu/public-1");
  await expect(page).toHaveURL(/\/tr\/qr-menu\/public-1$/);
  await expect(page.getByRole("heading", { name: "Guest menu" })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Live coffee" }),
  ).toBeVisible();
});

test("public QR menu shows a designed not-found state", async ({ page }) => {
  await page.goto("/en/qr-menu/missing");
  await expect(
    page.getByRole("heading", { name: "Menu not found" }),
  ).toBeVisible();
});
