/*
 * Counter-bill cashier flow (Web PLAN 13.2).
 *
 * This covers the no-table path against the deterministic mock backend:
 * open, add a barcode line, take payment and close the bill.
 */
import { expect, test } from "@playwright/test";

test("counter sale goes from barcode to payment and close without a table", async ({
  page,
}) => {
  await page.goto("/en/login");
  await page.getByLabel("Email").fill("realtime@demo.cafe");
  await page.getByRole("textbox", { name: "Password" }).fill("Demo!2345");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/en/dashboard");
  await page.goto("/en/bills");

  await expect(
    page.getByRole("button", { name: "New counter sale" }),
  ).toBeVisible();
  const openResponse = page.waitForResponse(
    (response) =>
      response.url().includes("/v1/bills") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "New counter sale" }).click();
  expect((await openResponse).status()).toBe(201);

  await expect(page.getByRole("heading", { name: "Counter" })).toBeVisible();
  await page.getByRole("button", { name: "Open camera scanner" }).click();
  await expect(
    page.getByRole("heading", { name: "Scan a barcode" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close camera scanner" }).click();
  await expect(
    page.getByRole("heading", { name: "Scan a barcode" }),
  ).toHaveCount(0);
  const barcode = page.getByLabel("Product barcode");
  await barcode.fill("8690000000012");
  await barcode.press("Enter");
  await expect(page.getByText("Barcode coffee")).toBeVisible();

  await page.getByRole("button", { name: "Send and print ticket" }).click();
  await expect(page.getByRole("heading", { name: "Bar" })).toBeVisible();

  const addTenPercentDiscount = async () => {
    await page.getByRole("button", { name: "Add discount" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Value").fill("10");
    await dialog.getByLabel("Reason").fill("Loyalty");
    await dialog.getByRole("button", { name: "Apply discount" }).click();
    await expect(
      page.getByRole("paragraph").filter({ hasText: "Loyalty" }),
    ).toBeVisible();
  };

  await addTenPercentDiscount();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(
    page.getByRole("paragraph").filter({ hasText: "Loyalty" }),
  ).toHaveCount(0);
  await addTenPercentDiscount();

  await page.getByLabel("Payment amount").fill("9");
  await page.getByRole("button", { name: "Take payment" }).click();
  await expect(page.getByText("Remaining").first().locator("..")).toContainText(
    "0.00",
  );

  await page.getByRole("button", { name: "Close bill" }).click();
  await expect(page.getByText("Payment slip")).toBeVisible();
});
