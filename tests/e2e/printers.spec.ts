/*
 * Cloud printing & stations end-to-end spec (Phase 20.6):
 * - owner opens /printers, sees empty computer state and POS Cloud download;
 * - adds a station, toggles auto-send to kitchen, and triggers a test print;
 * - verifies the Printers indicator appears on the dashboard.
 */
import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow } from "./overflow";

const PASSWORD = "Demo!2345";

test("owner manages stations, auto-send, and test print in Printers app", async ({
  page,
}) => {
  await page.goto("/en/login");
  await page.getByLabel("Email").fill("realtime@demo.cafe");
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.locator("form button[type=submit]").click();
  await expect(page).toHaveURL(/\/en\/(dashboard|signed-in)/, {
    timeout: 15_000,
  });

  await page.goto("/en/printers");
  await expect(page.getByRole("heading", { name: "Printers" })).toBeVisible();
  await expect(page.getByText(/No computer is paired yet/)).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.getByLabel("Station name").fill("Kitchen");
  await page.getByRole("button", { name: "Add station" }).click();
  await expect(page.getByText("Station saved.")).toBeVisible();
  await expect(
    page.getByText("Kitchen", { exact: true }).first(),
  ).toBeVisible();

  await page.getByRole("button", { name: "Test print" }).first().click();
  await expect(page.getByText("Test print queued.")).toBeVisible();

  // The label says the current state, which the shared mock keeps between runs.
  await page.getByRole("checkbox", { name: /^(On|Off)$/ }).click();
  await expect(page.getByText("Print settings updated.")).toBeVisible();
  await expectNoHorizontalOverflow(page);

  await page.goto("/en/dashboard");
  await expect(page.locator("[data-printer-status]:visible")).toBeVisible();
});
