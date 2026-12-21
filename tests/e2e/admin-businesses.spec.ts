/*
 * Admin business list and detail e2e (Web PLAN 9.2).
 *
 * Covers:
 * - Unauthenticated redirect from `/admin/businesses` to `/admin/login`.
 * - Admin login, business list load, cursor "Load more" pagination,
 *   status filtering, and navigating into business detail with members
 *   and status.
 * - Verified across both `en` and `tr` locales and all 4 Playwright viewport
 *   projects with `expectNoHorizontalOverflow` (including 320x568).
 */
import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow } from "./overflow";

const LOCALES = ["en", "tr"] as const;

const COPY = {
  en: {
    loginHeading: "Sign in",
    emailLabel: "Email",
    passwordLabel: "Password",
    submitButton: "Sign in",
    businessesHeading: "Businesses",
    loadMore: "Load more",
    pendingPayment: "Pending payment",
    allStatuses: "All statuses",
    membersHeading: "Members",
    backToList: "Back to businesses",
    closeAction: "Close business",
    closeDialogTitle: "Close this business?",
    confirmClose: "Confirm close",
    reasonLabel: "Reason",
    loadMoreHistory: "Load more history",
    cancelledStatus: "Cancelled",
  },
  tr: {
    loginHeading: "Giriş yap",
    emailLabel: "E-posta",
    passwordLabel: "Parola",
    submitButton: "Giriş yap",
    businessesHeading: "İşletmeler",
    loadMore: "Daha fazla yükle",
    pendingPayment: "Ödeme bekliyor",
    allStatuses: "Tüm durumlar",
    membersHeading: "Üyeler",
    backToList: "İşletmelere dön",
    closeAction: "İşletmeyi kapat",
    closeDialogTitle: "Bu işletme kapatılsın mı?",
    confirmClose: "Kapatmayı onayla",
    reasonLabel: "Gerekçe",
    loadMoreHistory: "Geçmişi yükle",
    cancelledStatus: "İptal edildi",
  },
} as const;

for (const locale of LOCALES) {
  test.describe(`Admin businesses (${locale})`, () => {
    test("redirects unauthenticated visitors to admin login", async ({
      page,
    }) => {
      await page.goto(`/${locale}/admin/businesses`);
      await expect(page).toHaveURL(new RegExp(`/${locale}/admin/login$`));
      await expect(
        page.getByRole("heading", { name: COPY[locale].loginHeading }),
      ).toBeVisible();
      await expectNoHorizontalOverflow(page);
    });

    test("lists, paginates, filters, and opens business detail", async ({
      page,
    }) => {
      const c = COPY[locale];

      await page.goto(`/${locale}/admin/login`);
      await page.getByLabel(c.emailLabel).fill("admin@pos.example");
      await page
        .getByLabel(c.passwordLabel, { exact: true })
        .fill("Admin!2345");
      await page.getByRole("button", { name: c.submitButton }).click();

      await expect(page).toHaveURL(new RegExp(`/${locale}/admin$`));

      await page.goto(`/${locale}/admin/businesses`);
      await expect(
        page
          .getByRole("main")
          .getByRole("heading", { name: c.businessesHeading }),
      ).toBeVisible();
      await expect(
        page.getByText("Cafe Mavi").locator("visible=true").first(),
      ).toBeVisible();
      await expect(
        page.getByText("Roast House").locator("visible=true").first(),
      ).toBeVisible();
      await expectNoHorizontalOverflow(page);

      // Cursor pagination: Load more appends page 2
      await page.getByRole("button", { name: c.loadMore }).click();
      await expect(
        page.getByText("Closed Bistro").locator("visible=true").first(),
      ).toBeVisible();
      await expectNoHorizontalOverflow(page);

      // Filter by Pending payment
      await page.getByRole("button", { name: c.pendingPayment }).click();
      await expect(
        page.getByText("Roast House").locator("visible=true").first(),
      ).toBeVisible();
      await expect(page.getByText("Cafe Mavi")).toHaveCount(0);

      // Reset to all statuses and open Cafe Mavi detail
      await page.getByRole("button", { name: c.allStatuses }).click();
      await expect(
        page.getByText("Cafe Mavi").locator("visible=true").first(),
      ).toBeVisible();
      await page
        .locator('a[href$="/admin/businesses/biz-e2e-1"]:visible')
        .first()
        .click();

      await expect(page).toHaveURL(
        new RegExp(`/${locale}/admin/businesses/biz-e2e-1$`),
      );
      await expect(
        page.getByRole("heading", { name: "Cafe Mavi" }),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", { name: c.membersHeading }),
      ).toBeVisible();
      await expect(
        page.getByText("Ayse Yilmaz").locator("visible=true").first(),
      ).toBeVisible();
      await expect(
        page.getByText("owner@cafemavi.com").locator("visible=true").first(),
      ).toBeVisible();
      await page
        .getByRole("button", { name: /Create user|Kullanıcı oluştur/ })
        .click();
      await page.locator("#admin-user-name").fill("New Cashier");
      await page.locator("#admin-user-email").fill("cashier@example.com");
      await page.locator("#admin-user-reason").fill("Staffing change");
      await page
        .getByRole("dialog")
        .getByRole("button", { name: /Create user|Kullanıcı oluştur/ })
        .click();
      await expect(page.getByText("Temp-E2E-123!")).toBeVisible();
      await page.getByRole("button", { name: /Done|Tamam/ }).click();
      await expectNoHorizontalOverflow(page);

      await page.getByRole("button", { name: c.closeAction }).click();
      await expect(
        page.getByRole("heading", { name: c.closeDialogTitle }),
      ).toBeVisible();
      await page.getByLabel(c.reasonLabel).fill("Compliance review");
      await page.getByRole("button", { name: c.confirmClose }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(
        page.getByRole("heading", {
          name: /Subscription administration|Abonelik yönetimi/,
        }),
      ).toBeVisible();
      await expect(page.getByText("manual").first()).toBeVisible();
      await page.getByRole("button", { name: c.loadMoreHistory }).click();
      await expect(page.getByText(c.cancelledStatus).first()).toBeVisible();
      await expectNoHorizontalOverflow(page);

      await page.getByRole("link", { name: c.backToList }).click();
      await expect(page).toHaveURL(new RegExp(`/${locale}/admin/businesses$`));
    });
  });
}
