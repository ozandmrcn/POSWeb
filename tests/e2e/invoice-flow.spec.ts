/*
 * Closed-bill e-Document flow (Web PLAN 13.10).
 *
 * The mock provider returns a QUEUED request so the browser covers the real
 * request form, list and detail surface without pretending that a live
 * integrator is configured.
 */
import { expect, test } from "@playwright/test";
import { openCounterSale } from "./helpers";

test("queues an invoice request from a closed counter bill", async ({
  page,
}) => {
  await page.goto("/en/login");
  await page.getByLabel("Email").fill("realtime@demo.cafe");
  await page.getByRole("textbox", { name: "Password" }).fill("Demo!2345");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/en/dashboard");
  await page.goto("/en/bills");

  await openCounterSale(page, "New counter sale");
  await expect(page.getByRole("heading", { name: "Counter" })).toBeVisible();
  const barcode = page.getByLabel("Product barcode");
  await barcode.fill("8690000000012");
  await barcode.press("Enter");
  await expect(page.getByText("Barcode coffee")).toBeVisible();
  await page.getByRole("button", { name: "Keyboard" }).click();
  await page.getByLabel("Payment amount").fill("10");
  await page.getByRole("button", { name: "Take payment" }).click();
  await page.getByRole("button", { name: "Close bill" }).click();

  await expect(
    page.getByRole("heading", { name: "Invoice request" }),
  ).toBeVisible();
  await page.getByLabel("Buyer name").fill("Demo Buyer");
  await page.getByLabel("Buyer email (optional)").fill("buyer@example.com");
  await page.getByRole("button", { name: "Request invoice" }).click();

  await expect(page.getByText("Queued").first()).toBeVisible();
  await page.getByRole("button", { name: /Queued/ }).click();
  await expect(page.getByText("Request details")).toBeVisible();
  await expect(page.getByText("Demo Buyer").last()).toBeVisible();
});
