/*
 * Reports history screen e2e coverage (the canonical /reports route reclaimed
 * by Web PLAN 16.5). The mock backend returns CLOSED/CANCELLED bills with
 * receipts and audit logs so the browser verifies the chronological list,
 * expandable details, receipt reprint, status filter and both locales.
 */
import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow } from "./overflow";

test("reports history shows chronological closed bills with expandable details", async ({
  page,
}) => {
  await page.goto("/tr/login");
  await page.getByLabel("E-posta").fill("realtime@demo.cafe");
  await page.getByRole("textbox", { name: "Parola" }).fill("Demo!2345");
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await page.waitForURL("**/tr/dashboard");

  await page.goto("/tr/reports");
  await expect(
    page.getByRole("heading", { name: "Rapor geçmişi", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Zaman içi geçmiş")).toBeVisible();

  // Status filter shows both Closed and Cancelled
  await expect(
    page.getByRole("button", { name: "Kapalı", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "İptal", exact: true }),
  ).toBeVisible();

  // At least one closed bill is listed (from mock backend)
  await expect(page.locator("text=Kapalı:").first()).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test("reports history expands bill details showing items, totals, receipts and audit log", async ({
  page,
}) => {
  await page.goto("/tr/login");
  await page.getByLabel("E-posta").fill("realtime@demo.cafe");
  await page.getByRole("textbox", { name: "Parola" }).fill("Demo!2345");
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await page.waitForURL("**/tr/dashboard");

  await page.goto("/tr/reports");
  await expect(
    page.getByRole("heading", { name: "Rapor geçmişi" }),
  ).toBeVisible();

  // Expand the seeded bill that has a receipt (the button is the whole card).
  // Other specs close bills on the shared mock, so it may not be the newest.
  const seededBillCard = page
    .locator("article")
    .filter({ hasText: "2 Oca 2026" });
  await seededBillCard.getByRole("button").first().click();

  // Details sections are visible
  await expect(
    page.getByRole("heading", { name: "Alınan ürünler" }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Toplamlar" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "İndirimler" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ödemeler" })).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "KDV ayrıştırma" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Kesilen fişler" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Denetim kaydı" }),
  ).toBeVisible();

  // Expand the receipt snapshot to see the reprint button
  await page.getByText("Fiş anlık görüntüsü").first().click();

  // Receipt reprint button is present
  await expect(page.getByRole("button", { name: "Yeniden kes" })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test("reports history filters to cancelled bills", async ({ page }) => {
  await page.goto("/tr/login");
  await page.getByLabel("E-posta").fill("realtime@demo.cafe");
  await page.getByRole("textbox", { name: "Parola" }).fill("Demo!2345");
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await page.waitForURL("**/tr/dashboard");

  await page.goto("/tr/reports");
  await page.getByRole("button", { name: "İptal" }).click();

  await expect(page.getByText("İptal:")).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test("reports history renders English heading and content", async ({
  page,
}) => {
  await page.goto("/en/login");
  await page.getByLabel("Email").fill("realtime@demo.cafe");
  await page.getByRole("textbox", { name: "Password" }).fill("Demo!2345");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/en/dashboard");

  await page.goto("/en/reports");
  await expect(
    page.getByRole("heading", { name: "Reports history", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Chronological history")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Closed", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Cancelled", exact: true }),
  ).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test("analytics route still works and shows the Analytics workspace", async ({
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
});
