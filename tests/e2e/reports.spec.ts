/*
 * Analytics workspace e2e coverage (the canonical /analytics route, with
 * /reports as a temporary redirect). The mock backend returns the same
 * integer report fields as the API contract so the browser verifies the date
 * picker, payment-method labels, responsive chart surface and CSV actions
 * together.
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

  await page.goto("/tr/analytics");
  await expect(
    page.getByRole("heading", { name: "Analitik", exact: true }),
  ).toBeVisible();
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

  await page.goto("/tr/analytics");
  await page.getByRole("tab", { name: "Aralık" }).click();
  await page.getByLabel("Başlangıç").fill("2026-01-01");
  await page.getByLabel("Bitiş").fill("2027-01-02");

  await expect(
    page.getByText("366 takvim günü veya daha kısa bir aralık seçin."),
  ).toBeVisible();
  await expect(page.getByText("Aralık seçmeden rapor yok.")).toBeVisible();
});

test("legacy /reports returns a temporary locale-preserving redirect", async ({
  request,
}) => {
  for (const locale of ["tr", "en"] as const) {
    const response = await request.get(`/${locale}/reports`, {
      maxRedirects: 0,
    });
    expect(response.status()).toBe(307);
    expect(response.headers().location).toBe(`/${locale}/analytics`);
  }
});

test("analytics renders the English heading and the legacy route redirects there", async ({
  page,
}) => {
  await page.goto("/en/login");
  await page.getByLabel("Email").fill("realtime@demo.cafe");
  await page.getByRole("textbox", { name: "Password" }).fill("Demo!2345");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/en/dashboard");

  await page.goto("/en/reports");
  await expect(page).toHaveURL("/en/analytics");
  await expect(
    page.getByRole("heading", { name: "Analytics", exact: true }),
  ).toBeVisible();
  await expectNoHorizontalOverflow(page);
});
