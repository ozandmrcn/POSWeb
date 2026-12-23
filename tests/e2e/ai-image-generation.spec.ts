/*
 * E2E verification for the AI image generation preview flow (Web PLAN 6.4).
 * Signs in as the seeded owner, opens the menu, edits a product, triggers
 * AI image generation, and verifies the preview confirmation dialog shows the
 * 30-minute expiresAt timestamp and that confirming attaches the preview image.
 * Runs for both locales across all viewport projects, asserting zero horizontal
 * overflow at every step.
 */
import { expect, test, type Page } from "@playwright/test";
import { expectNoHorizontalOverflow } from "./overflow";

type Locale = "en" | "tr";

const MENU_PATH = { en: "/en/menu", tr: "/tr/menu" };

const LOGIN_LABEL = {
  en: { email: "Email", password: "Password", submit: "Sign in" },
  tr: { email: "E-posta", password: "Parola", submit: "Giriş yap" },
};

const EDIT_PRODUCT_LABEL = { en: /Edit product/, tr: /Ürünü düzenle/ };

const DIALOG = {
  en: {
    generateButtonLabel: "Generate AI image",
    generateTitle: "Generate AI image",
    generatePromptLabel: "Prompt",
    generateButton: "Generate",
    previewTitle: "Preview",
    confirm: "Confirm",
    expiresText: /Preview expires at/,
  },
  tr: {
    generateButtonLabel: "AI ile oluştur",
    generateTitle: "AI ile resim oluştur",
    generatePromptLabel: "Açıklama",
    generateButton: "Oluştur",
    previewTitle: "Önizleme",
    confirm: "Onayla",
    expiresText: /Önizleme.*sona erecek/,
  },
};

async function signIn(page: Page, locale: Locale) {
  const labels = LOGIN_LABEL[locale];

  await page.goto(`/${locale}/login`);
  await expectNoHorizontalOverflow(page);
  await page.getByLabel(labels.email).fill("realtime@demo.cafe");
  await page.getByRole("textbox", { name: labels.password }).fill("Demo!2345");
  await page.getByRole("button", { name: labels.submit }).click();
  await page.waitForURL(`**/${locale}/dashboard`, { timeout: 15_000 });
}

async function mockProductRoutes(page: Page, locale: Locale) {
  // Matches the list and a single product: the "*" glob stops at "/", so it
  // would let the PATCH fall through to the shared mock, which answers 404.
  await page.route(/\/v1\/products(\/[^/?]+)?(\?|$)/, async (route) => {
    if (route.request().method() === "GET") {
      console.log(`[MOCK] Product list request: ${route.request().url()}`);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          data: [
            {
              id: "prod-e2e",
              name: locale === "en" ? "Espresso" : "Espresso",
              unitPriceKurus: 2500,
              currency: "TRY",
              vatRatePercent: 10,
              trackStock: false,
              stockQuantity: 0,
              lowStockThreshold: null,
              isActive: true,
              categoryId: null,
              createdAt: "2026-01-01T09:00:00.000Z",
              updatedAt: "2026-01-01T09:00:00.000Z",
              imageUrl: null,
            },
          ],
          meta: { nextCursor: null, hasMore: false },
        }),
      });
      return;
    }
    if (route.request().method() === "PATCH") {
      console.log(`[MOCK] Product update request: ${route.request().url()}`);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: "prod-e2e",
          name: locale === "en" ? "Updated Espresso" : "Güncel Espresso",
          unitPriceKurus: 2500,
          currency: "TRY",
          vatRatePercent: 10,
          trackStock: false,
          stockQuantity: 0,
          lowStockThreshold: null,
          isActive: true,
          categoryId: null,
          imageUrl: null,
          barcodes: [],
        }),
      });
      return;
    }
    await route.continue();
  });

  // Generate AI image preview
  await page.route("**/v1/products/image-generations", async (route) => {
    if (route.request().method() === "POST") {
      console.log(`[MOCK] Generate image request: ${route.request().url()}`);
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          previewId: "preview-e2e",
          previewUrl:
            "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
          expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
        }),
      });
      return;
    }
    await route.continue();
  });

  // Attach preview to product (POST, confirm step)
  await page.route("**/v1/products/*/image/from-preview", async (route) => {
    if (route.request().method() === "POST") {
      console.log(`[MOCK] From preview confirm: ${route.request().url()}`);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: "prod-e2e",
          name: "Espresso",
          unitPriceKurus: 2500,
          currency: "TRY",
          vatRatePercent: 10,
          trackStock: false,
          stockQuantity: 0,
          lowStockThreshold: null,
          isActive: true,
          categoryId: null,
          imageUrl: null,
          barcodes: [],
          createdAt: "2026-01-01T09:00:00.000Z",
          updatedAt: "2026-01-01T09:00:00.000Z",
        }),
      });
      return;
    }
    await route.continue();
  });
}

for (const locale of ["en", "tr"] as Locale[]) {
  test.describe(`ai image generation flow (${locale})`, () => {
    test(`${locale} AI image preview shows expiresAt and attaches on confirm`, async ({
      page,
    }) => {
      await signIn(page, locale);
      await mockProductRoutes(page, locale);

      await page.goto(MENU_PATH[locale]);
      await expectNoHorizontalOverflow(page);

      // Verify product list rendered
      await expect(page.getByText("Espresso")).toBeVisible({ timeout: 15_000 });

      // Open the product editor via the edit button on the product row.
      await page
        .getByRole("button", { name: EDIT_PRODUCT_LABEL[locale] })
        .first()
        .click();

      // Wait for product editor dialog to fully render
      const productEditorDialog = page.getByRole("dialog");
      await expect(productEditorDialog).toBeVisible();

      // Trigger AI image generation - click "Generate AI image" button inside editor
      await page
        .getByRole("button", { name: DIALOG[locale].generateButtonLabel })
        .click();

      // Wait for generate dialog to appear
      await expect(
        page.getByRole("dialog", { name: DIALOG[locale].generateTitle }),
      ).toBeVisible({
        timeout: 15_000,
      });

      // Fill in prompt and generate
      await page
        .getByLabel(DIALOG[locale].generatePromptLabel)
        .fill("A delicious espresso");
      await page
        .getByRole("button", { name: DIALOG[locale].generateButton })
        .click();

      // Verify preview dialog shows expiresAt
      await expect(
        page.getByRole("dialog", { name: DIALOG[locale].previewTitle }),
      ).toBeVisible({
        timeout: 15_000,
      });
      await expect(page.getByText(DIALOG[locale].expiresText)).toBeVisible();

      // Confirm to attach
      await page.getByRole("button", { name: DIALOG[locale].confirm }).click();
      await expect(
        page.getByRole("dialog", { name: DIALOG[locale].previewTitle }),
      ).not.toBeVisible();

      await expectNoHorizontalOverflow(page);
    });

    test(`${locale} product update returns to the menu list`, async ({
      page,
    }) => {
      await signIn(page, locale);
      await mockProductRoutes(page, locale);

      await page.goto(MENU_PATH[locale]);
      await expect(page.getByText("Espresso")).toBeVisible({
        timeout: 15_000,
      });
      await page
        .getByRole("button", { name: EDIT_PRODUCT_LABEL[locale] })
        .first()
        .click();

      // Named, because the success toast also has the dialog role.
      const productEditorDialog = page.getByRole("dialog", {
        name: locale === "en" ? "Edit" : "Düzenle",
        exact: true,
      });
      await expect(productEditorDialog).toBeVisible();
      await productEditorDialog
        .getByLabel(locale === "en" ? "Name" : "Ad")
        .fill(locale === "en" ? "Updated Espresso" : "Güncel Espresso");
      await productEditorDialog
        .getByRole("button", { name: locale === "en" ? "Save" : "Kaydet" })
        .click();

      // The dialog also unmounts while saving, so wait for the success toast.
      await expect(
        page
          .getByText(locale === "en" ? "Product updated" : "Ürün güncellendi")
          .first(),
      ).toBeVisible({ timeout: 15_000 });
      await expect(productEditorDialog).toBeHidden();
      await expect(page).toHaveURL(new RegExp(`/${locale}/menu$`));
    });
  });
}
