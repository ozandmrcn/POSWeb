/*
 * Overview screen e2e coverage (Web PLAN 16.6): live table occupancy plus
 * the left-to-right 00-23 hourly sales progression chart from
 * GET /v1/reports/hourly. The mock backend supplies the buckets and the
 * current occupancy, so nothing on this screen is client-invented data.
 * The screen is reachable by its route; the dock contract keeps six
 * destinations, so the spec navigates to /overview directly.
 */
import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";
import { expectNoHorizontalOverflow } from "./overflow";

test("overview shows live table occupancy and the hourly chart in Turkish", async ({
  page,
}) => {
  await signIn(page);

  await page.goto("/tr/overview");
  await expect(
    page.getByRole("heading", { name: "Genel bakış", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("İşletme genel bakışı")).toBeVisible();

  // Live occupancy summary from the backend, labelled and never invented.
  await expect(page.getByText("Masa doluluku")).toBeVisible();
  await expect(page.getByText("Toplam masa")).toBeVisible();
  await expect(page.getByText("Dolu masa")).toBeVisible();
  await expect(page.getByText("Boş masa")).toBeVisible();

  // Left-to-right hourly progression chart, 00-23 server nodes.
  await expect(
    page.getByRole("img", {
      name: "Saatlik satış ilerlemesi, 00-23, gelir API para biriminde",
    }),
  ).toBeVisible();
  await expect(page.getByText("00", { exact: true })).toBeVisible();
  await expect(page.getByText("12", { exact: true })).toBeVisible();
  await expect(page.getByText("23", { exact: true })).toBeVisible();

  // Sparse minute buckets render one polyline per active hour and a
  // HH:mm tooltip per minute; the mock supplies them for the day.
  await expect(page.locator("svg polyline").first()).toBeVisible();
  await expect(page.locator("svg polyline")).toHaveCount(7);
  await expect(
    page.locator("svg title").filter({ hasText: "08:30" }).first(),
  ).toBeVisible();

  await expectNoHorizontalOverflow(page);
});

test("overview renders English labels and values", async ({ page }) => {
  await signIn(page);

  await page.goto("/en/overview");
  await expect(
    page.getByRole("heading", { name: "Overview", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Operations overview")).toBeVisible();

  await expect(page.getByText("Table occupancy")).toBeVisible();
  await expect(page.getByText("Total tables")).toBeVisible();
  await expect(page.getByText("Occupied tables")).toBeVisible();
  await expect(page.getByText("Free tables")).toBeVisible();

  await expect(
    page.getByRole("img", {
      name: "Hourly sales progression, 00-23, revenue in the API currency",
    }),
  ).toBeVisible();
  await expect(page.getByText("00", { exact: true })).toBeVisible();
  await expect(page.getByText("12", { exact: true })).toBeVisible();
  await expect(page.getByText("23", { exact: true })).toBeVisible();

  await expectNoHorizontalOverflow(page);
});
