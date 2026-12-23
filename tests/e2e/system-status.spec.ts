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
  // The dashboard renders compact indicators: internet, server, realtime.
  const visibleStatus = page.locator('[aria-label="Sistem durumu"]:visible');
  await expect(visibleStatus).toHaveCount(1);
  await expect(visibleStatus).toContainText("İnternetBağlı");
  await expect(visibleStatus).toContainText("SunucuAktif");
  await expect(visibleStatus).toContainText("SenkronizasyonAktif");
  await expect(page.getByText("Preview mode")).toHaveCount(0);

  await page.goto("/tr/settings");
  await expect(page.getByText("Aktif işletme")).toBeVisible();
  await expect(page.getByTestId("system-status-state")).toHaveAttribute(
    "data-state",
    "online",
  );

  await page.route("**/v1/health", (route) => route.abort());
  await page.reload();
  await expect(page.getByTestId("system-status-state")).toHaveAttribute(
    "data-state",
    "offline",
  );
  await page.goto("/tr/dashboard");
  await expect(visibleStatus).toContainText("Sunucu kullanılamıyor");
  await page.unroute("**/v1/health");

  await page.goto("/en/settings");
  await expect(page.getByText("Active business")).toBeVisible();
});
