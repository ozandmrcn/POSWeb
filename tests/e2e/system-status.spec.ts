/*
 * System status e2e coverage. The mock backend serves `/v1/health`; the
 * aborted request verifies the designed offline state without pretending that
 * a browser-local failure is a business authorization decision.
 */
import { expect, test, type Page } from "@playwright/test";

async function signIn(page: Page) {
  await page.goto("/tr/login");
  await page.getByLabel("E-posta").fill("realtime@demo.cafe");
  await page.getByRole("textbox", { name: "Parola" }).fill("Demo!2345");
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await page.waitForURL("**/tr/dashboard");
}

test("dashboard and settings show real backend and realtime status", async ({
  page,
}) => {
  await signIn(page);

  await page.goto("/tr/dashboard");
  const visibleStatus = page.locator('[data-system-status="true"]:visible');
  await expect(visibleStatus).toHaveCount(1);
  await expect(visibleStatus.getByText("Sunucu aktif")).toBeVisible();
  await expect(page.getByText("Preview mode")).toHaveCount(0);

  await page.goto("/tr/settings");
  await expect(page.getByText("Aktif işletme")).toBeVisible();
  await expect(page.getByText("Son güncelleme")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Güncelle ve senkronize et" }),
  ).toBeVisible();

  await page.route("**/v1/health", (route) => route.abort());
  await page.getByRole("button", { name: "Güncelle ve senkronize et" }).click();
  await expect(page.getByText("Sunucu kullanılamıyor")).toBeVisible();
  await page.unroute("**/v1/health");

  await page.goto("/en/settings");
  await expect(page.getByText("Active business")).toBeVisible();
  await expect(page.getByText("Last update")).toBeVisible();
});
