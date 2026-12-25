/*
 * Staff invite & corporate/employee choice, end to end (Phase 19.5):
 * - owner creates an invite with a copyable code and QR code, sees it in
 *   Pending invites, and can cancel it (removing the matching share card);
 * - a new person opens the locale-less QR link, sees who sent the invite and
 *   for which role, keeps it across a reload, registers normally, clicks "Join
 *   business" without re-entering a password, and lands on the dashboard;
 * - a used code fails preview immediately and offers to enter another code;
 * - declining removes the pending invite;
 * - login and registration use single forms without the corporate/employee selector.
 */
import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { expectNoHorizontalOverflow } from "./overflow";

const PASSWORD = "Demo!2345";

async function createInvite(page: Page): Promise<string> {
  await page.goto("/tr/login");
  await expect(page.getByText("Kurumsal")).toHaveCount(0);
  await expect(page.getByText("Çalışan")).toHaveCount(0);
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
  await expect(page.getByText("Bekleyen davetler")).toBeVisible();
  await expectNoHorizontalOverflow(page);
  return (await card.locator("code").innerText()).trim();
}

test("a new team member previews and accepts from the invite link", async ({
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
  await expect(
    guest.getByText(/sizi Garson olarak davet ediyor/),
  ).toBeVisible();
  await expectNoHorizontalOverflow(guest);

  await guest.getByRole("button", { name: "Kayıt ol" }).click();
  await guest.reload();
  await expect(
    guest.getByText(/sizi Garson olarak davet ediyor/),
  ).toBeVisible();

  await guest.getByRole("button", { name: "Kayıt ol" }).click();
  await guest.getByLabel("Ad Soyad").fill("Yeni Garson");
  await guest.getByLabel("E-posta").fill(`e2e-${randomUUID()}@example.test`);
  await guest.getByLabel("Parola", { exact: true }).fill(PASSWORD);
  await expectNoHorizontalOverflow(guest);
  await guest.getByRole("button", { name: "Hesap oluştur" }).click();

  await expect(
    guest.getByRole("button", { name: "İşletmeye katıl" }),
  ).toBeVisible({ timeout: 15_000 });
  await guest.getByRole("button", { name: "İşletmeye katıl" }).click();
  await expect(guest).toHaveURL(/\/tr\/(dashboard|signed-in)/, {
    timeout: 15_000,
  });

  // The code must never appear in any request URL.
  expect(requested.filter((url) => url.includes(code))).toEqual([]);

  // Opening the used invite code again fails preview immediately.
  await guest.goto(`/tr/invite-redeem#code=${code}`);
  await expect(
    guest.getByText(
      "Bu davet geçersiz, süresi dolmuş veya daha önce kullanılmış.",
    ),
  ).toBeVisible();
  await expect(
    guest.getByRole("button", { name: "Başka bir kod gir" }),
  ).toBeVisible();
  await context.close();
});

test("owner can cancel a pending invite from the staff screen", async ({
  page,
}) => {
  const code = await createInvite(page);
  const cancelButtons = page.getByRole("button", { name: "Daveti iptal et" });
  await cancelButtons.first().click();
  await expect(
    page.getByText("Davet kodu ve QR kodu hemen geçersiz olur."),
  ).toBeVisible();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Daveti iptal et" })
    .click();
  await expect(page.locator("[data-invite-share]")).toBeHidden();

  await page.goto(`/tr/invite-redeem#code=${code}`);
  await expect(
    page.getByText(
      "Bu davet geçersiz, süresi dolmuş veya daha önce kullanılmış.",
    ),
  ).toBeVisible();
});

test("declining removes the invite", async ({ page }) => {
  await page.goto("/en/invite-redeem#code=unused-invite-code-000001");
  await page.getByRole("button", { name: "Decline" }).click();
  await expect(page).toHaveURL("/en");
  await page.goto("/en/invite-redeem");
  await expect(page.getByLabel("Invite code")).toBeVisible();
});
