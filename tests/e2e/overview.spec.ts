/*
 * The overview at the top of /analytics (Web PLAN 24): live table occupancy
 * and today's sales, 00-23 with minute points, from GET /v1/reports/hourly.
 */
import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";
import { expectNoHorizontalOverflow } from "./overflow";

test("overview shows live table occupancy and the hourly chart in Turkish", async ({
  page,
}) => {
  await signIn(page);

  await page.goto("/tr/analytics");
  await expect(
    page.getByRole("heading", { name: "Genel bakış", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("İşletme genel bakışı")).toBeVisible();

  // Live occupancy summary from the backend, labelled and never invented.
  await expect(page.getByText("Masa doluluğu")).toBeVisible();
  await expect(page.getByText("Toplam masa")).toBeVisible();
  await expect(page.getByText("Dolu masa")).toBeVisible();
  await expect(page.getByText("Boş masa")).toBeVisible();

  // Left-to-right hourly progression chart, 00-23 server nodes.
  await expect(
    page.getByRole("group", {
      name: "Saatlik satış ilerlemesi, 00-23, gelir API para biriminde",
    }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("group", {
        name: "Saatlik satış ilerlemesi, 00-23, gelir API para biriminde",
      })
      .getByText("00", { exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("group", {
        name: "Saatlik satış ilerlemesi, 00-23, gelir API para biriminde",
      })
      .getByText("12", { exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("group", {
        name: "Saatlik satış ilerlemesi, 00-23, gelir API para biriminde",
      })
      .getByText("23", { exact: true }),
  ).toBeVisible();

  // One line through the minute points; a tapped hour lists its times.
  await expect(page.locator("svg polyline")).toHaveCount(1);
  await page.getByRole("button", { name: /^08 / }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "08:30" }),
  ).toBeVisible();

  await expectNoHorizontalOverflow(page);
});

test("overview renders English labels and values", async ({ page }) => {
  await signIn(page);

  await page.goto("/en/analytics");
  await expect(
    page.getByRole("heading", { name: "Overview", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Operations overview")).toBeVisible();

  await expect(page.getByText("Table occupancy")).toBeVisible();
  await expect(page.getByText("Total tables")).toBeVisible();
  await expect(page.getByText("Occupied tables")).toBeVisible();
  await expect(page.getByText("Free tables")).toBeVisible();

  await expect(
    page.getByRole("group", {
      name: "Hourly sales progression, 00-23, revenue in the API currency",
    }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("group", {
        name: "Hourly sales progression, 00-23, revenue in the API currency",
      })
      .getByText("00", { exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("group", {
        name: "Hourly sales progression, 00-23, revenue in the API currency",
      })
      .getByText("12", { exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("group", {
        name: "Hourly sales progression, 00-23, revenue in the API currency",
      })
      .getByText("23", { exact: true }),
  ).toBeVisible();

  await expectNoHorizontalOverflow(page);
});
