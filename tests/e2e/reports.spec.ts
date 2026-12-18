/*
 * Reports workspace e2e coverage. The mock backend returns the same integer
 * report fields as the API contract so the browser verifies the date picker,
 * payment-method labels, responsive chart surface and CSV actions together.
 */
import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow } from "./overflow";

test("reports show server-backed breakdowns and range controls", async ({
  page,
}) => {
  await page.goto("/tr/login");
  await page.getByLabel("E-posta").fill("realtime@demo.cafe");
  await page.getByRole("textbox", { name: "Parola" }).fill("Demo!2345");
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await page.waitForURL("**/tr/dashboard");

  await page.goto("/tr/reports");
  await expect(page.getByRole("heading", { name: "Raporlar" })).toBeVisible();
  await expect(
    page.getByText("Tarihler işletmenin saat dilimine göre gösterilir"),
  ).toBeVisible();
  await expect(page.locator('[data-report-chart="true"]')).toHaveCount(1);
  await expectNoHorizontalOverflow(page);

  await page.getByRole("tab", { name: "Aralık" }).click();
  await page.getByLabel("Başlangıç").fill("2026-01-01");
  await page.getByLabel("Bitiş").fill("2026-01-31");

  await expect(page.getByText("Çeşitli kart").first()).toBeVisible();
  await expect(page.getByText("Diğer").first()).toBeVisible();
  await expect(
    page.getByRole("button", { name: "CSV dışa aktar" }),
  ).toBeVisible();
  await expect(page.locator('[data-report-chart="true"]')).toHaveCount(1);
  await expectNoHorizontalOverflow(page);
});

test("range picker blocks a range longer than 366 calendar days", async ({
  page,
}) => {
  await page.goto("/tr/login");
  await page.getByLabel("E-posta").fill("realtime@demo.cafe");
  await page.getByRole("textbox", { name: "Parola" }).fill("Demo!2345");
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await page.waitForURL("**/tr/dashboard");

  await page.goto("/tr/reports");
  await page.getByRole("tab", { name: "Aralık" }).click();
  await page.getByLabel("Başlangıç").fill("2026-01-01");
  await page.getByLabel("Bitiş").fill("2027-01-02");

  await expect(
    page.getByText("366 takvim günü veya daha kısa bir aralık seçin."),
  ).toBeVisible();
  await expect(page.getByText("Aralık seçmeden rapor yok.")).toBeVisible();
});
