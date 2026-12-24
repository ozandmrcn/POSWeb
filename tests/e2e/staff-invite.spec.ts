/*
 * Staff invite, end to end: the owner creates an invite with a copyable code and
 * a QR code; a new person opens the link without a locale, keeps the invite
 * across a reload, registers and lands in the workspace; another one declines.
 */
import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { expectNoHorizontalOverflow } from "./overflow";

const PASSWORD = "Demo!2345";

async function createInvite(page: Page): Promise<string> {
  await page.goto("/tr/login");
  await page.getByLabel("E-posta").fill("realtime@demo.cafe");
  await page.getByLabel("Parola", { exact: true }).fill(PASSWORD);
  await page.locator("form button[type=submit]").click();
  await expect(page).toHaveURL(/\/tr\/(dashboard|signed-in)/, {
    timeout: 15_000,
  });
  await page.goto("/tr/staff");
  await page.getByRole("button", { name: "Davet et" }).click();
  await page.getByRole("button", { name: "Oluştur" }).click();
  const card = page.locator("[data-invite-share]");
  await expect(card.getByText("Garson daveti hazır")).toBeVisible();
  await expect(
    card.getByRole("button", { name: "Kodu kopyala" }),
  ).toBeVisible();
  await expect(card.locator("svg rect").first()).toBeAttached();
  await expectNoHorizontalOverflow(page);
  return (await card.locator("code").innerText()).trim();
}

test("a new team member joins from the invite link", async ({
  page,
  browser,
}) => {
  const code = await createInvite(page);

  const context = await browser.newContext({
    locale: "tr-TR",
    viewport: page.viewportSize(),
  });
  const guest = await context.newPage();
  const requested: string[] = [];
  guest.on("request", (request) => requested.push(request.url()));

  // The printed path has no locale; the redirect must keep the fragment.
  await guest.goto(`/invite-redeem#code=${code}`);
  await expect(guest).toHaveURL(`/tr/invite-redeem#code=${code}`);
  await expect(guest.getByText("Bir işletmeye davet edildiniz")).toBeVisible();
  await expectNoHorizontalOverflow(guest);

  await guest.getByRole("button", { name: "Kayıt ol" }).click();
  await guest.reload();
  await expect(guest.getByText("Bir işletmeye davet edildiniz")).toBeVisible();

  await guest.getByRole("button", { name: "Kayıt ol" }).click();
  await guest.getByLabel("Ad Soyad").fill("Yeni Garson");
  await guest.getByLabel("E-posta").fill(`e2e-${randomUUID()}@example.test`);
  await guest.getByLabel("Parola", { exact: true }).fill(PASSWORD);
  await expectNoHorizontalOverflow(guest);
  await guest.getByRole("button", { name: "Kayıt ol ve katıl" }).click();
  await expect(guest).toHaveURL("/tr/signed-in", { timeout: 15_000 });

  expect(requested.filter((url) => url.includes(code))).toEqual([]);
  await context.close();
});

test("declining removes the invite", async ({ page }) => {
  await page.goto("/en/invite-redeem#code=unused-invite-code-000001");
  await page.getByRole("button", { name: "Decline" }).click();
  await expect(page).toHaveURL("/en");
  await page.goto("/en/invite-redeem");
  await expect(page.getByLabel("Invite code")).toBeVisible();
});
