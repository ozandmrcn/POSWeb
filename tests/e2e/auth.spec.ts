/*
 * Auth flow e2e (Web PLAN 3.3). Runs in every viewport project for both
 * locales against the real Next route handlers backed by the node:http
 * mock backend (tests/e2e/mock-backend.mjs, started by the Playwright
 * webServer config) — browser MSW cannot intercept server-side handler
 * calls, so this is the honest end-to-end path: register -> auto-login
 * -> signed-in placeholder -> reload restore -> already-signed-in login
 * redirect -> sign-out to the locale home. Also pins the generic 401 and
 * 429 texts (with the mock's raw marker asserted ABSENT), the httpOnly
 * refresh cookie, token-free response bodies, keyboard-only completion,
 * and no horizontal overflow at every viewport.
 */
import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { expectNoHorizontalOverflow } from "./overflow";

const MOCK_BACKEND = `http://localhost:${process.env.MOCK_BACKEND_PORT ?? 3199}`;

const TEXT = {
  en: {
    prefix: "/en",
    name: "Full name",
    email: "Email",
    password: "Password",
    registerSubmit: "Create account",
    signedInTitle: "You are signed in",
    signOut: "Sign out",
    invalidCredentials: "Email or password is incorrect.",
    rateLimited: "Too many attempts. Please try again in 30 seconds.",
    accountCreated: "Account created. Please sign in.",
    homeTitle: "Run your cafe from the counter",
  },
  tr: {
    prefix: "/tr",
    name: "Ad Soyad",
    email: "E-posta",
    password: "Parola",
    registerSubmit: "Hesap oluştur",
    signedInTitle: "Giriş yaptınız",
    signOut: "Çıkış yap",
    invalidCredentials: "E-posta veya parola hatalı.",
    rateLimited:
      "Çok fazla deneme yapıldı. Lütfen 30 saniye sonra tekrar deneyin.",
    accountCreated: "Hesap oluşturuldu. Lütfen giriş yapın.",
    homeTitle: "Kafenizi tezgahtan yönetin",
  },
} as const;

type Locale = keyof typeof TEXT;

function uniqueEmail() {
  return `e2e-${randomUUID()}@example.test`;
}

/** Collects every `/api/auth/*` response body so tests can prove no refresh token leaked. */
function collectAuthBodies(page: Page) {
  const bodies: string[] = [];
  page.on("response", (response) => {
    if (response.url().includes("/api/auth/")) {
      response
        .text()
        .then((text) => bodies.push(text))
        .catch(() => undefined);
    }
  });
  return bodies;
}

async function expectNoRefreshTokenLeak(
  page: Page,
  bodies: string[],
  expectCookie = true,
) {
  // Give in-flight body reads a tick to land before asserting.
  await page.waitForTimeout(100);
  const joined = bodies.join("\n");
  expect(joined).not.toContain("mock-refresh");
  expect(joined).not.toContain("refreshToken");
  const cookies = await page.context().cookies();
  const refreshCookie = cookies.find(
    (cookie) => cookie.name === "pos_user_refresh_token",
  );
  if (expectCookie) {
    expect(refreshCookie?.httpOnly).toBe(true);
  } else {
    // After sign-out the handler clears the cookie (Max-Age=0): it must be
    // gone or empty, never still holding a refresh token.
    expect(refreshCookie?.value ?? "").toBe("");
  }
  const visibleCookie = await page.evaluate(() => document.cookie);
  expect(visibleCookie).not.toContain("mock-refresh");
  expect(visibleCookie).not.toContain("pos_user_refresh_token");
}

for (const locale of ["en", "tr"] as Locale[]) {
  const text = TEXT[locale];

  test.describe(`auth flow (${locale})`, () => {
    test("register auto-logs in, reload restores, login redirects, sign-out returns home", async ({
      page,
    }) => {
      const bodies = collectAuthBodies(page);
      const email = uniqueEmail();

      await page.goto(`${text.prefix}/register`);
      await expectNoHorizontalOverflow(page);
      await page.getByLabel(text.name).fill("Test Owner");
      await page.getByLabel(text.email).fill(email);
      await page
        .getByLabel(text.password, { exact: true })
        .fill("correct-horse-12");
      await page.getByRole("button", { name: text.registerSubmit }).click();

      await expect(page).toHaveURL(`${text.prefix}/signed-in`, {
        timeout: 15_000,
      });
      await expect(
        page.getByRole("heading", { name: text.signedInTitle }),
      ).toBeVisible({ timeout: 15_000 });
      await expectNoRefreshTokenLeak(page, bodies);

      await page.reload();
      await expect(
        page.getByRole("heading", { name: text.signedInTitle }),
      ).toBeVisible({ timeout: 15_000 });
      await expect(page).toHaveURL(`${text.prefix}/signed-in`);

      await page.goto(`${text.prefix}/login`);
      await expect(page).toHaveURL(`${text.prefix}/signed-in`, {
        timeout: 15_000,
      });
      await expect(
        page.getByRole("heading", { name: text.signedInTitle }),
      ).toBeVisible({ timeout: 15_000 });

      await page.getByRole("button", { name: text.signOut }).click();
      await expect(page).toHaveURL(new RegExp(`${text.prefix}/?$`), {
        timeout: 15_000,
      });
      await expect(
        page.getByRole("heading", { name: text.homeTitle }),
      ).toBeVisible();
      await expectNoRefreshTokenLeak(page, bodies, false);
    });

    test("keeps the session center vertically scrollable on short phones", async ({
      page,
    }, testInfo) => {
      test.skip(
        testInfo.project.name !== "phone-320",
        "The short-phone overflow contract is only measured at 320x568.",
      );
      const email = uniqueEmail();

      await page.goto(`${text.prefix}/register`);
      await page.getByLabel(text.name).fill("Scroll Owner");
      await page.getByLabel(text.email).fill(email);
      await page
        .getByLabel(text.password, { exact: true })
        .fill("correct-horse-12");
      await page.getByRole("button", { name: text.registerSubmit }).click();
      await expect(page).toHaveURL(`${text.prefix}/signed-in`, {
        timeout: 15_000,
      });
      await expect(
        page.getByRole("heading", { name: text.signedInTitle }),
      ).toBeVisible({ timeout: 15_000 });

      const metrics = await page
        .locator('[data-session-center="true"]')
        .evaluate((main) => {
          const workspace = main.parentElement;
          return {
            workspaceClientHeight: workspace?.clientHeight ?? 0,
            workspaceScrollHeight: workspace?.scrollHeight ?? 0,
            workspaceOverflowY: workspace
              ? getComputedStyle(workspace).overflowY
              : "",
          };
        });

      expect(metrics.workspaceOverflowY).toBe("auto");
      expect(metrics.workspaceScrollHeight).toBeGreaterThan(
        metrics.workspaceClientHeight,
      );
    });

    test("wrong password shows only the generic message", async ({
      page,
      request,
    }) => {
      const email = uniqueEmail();
      const registered = await request.post(
        `${MOCK_BACKEND}/v1/auth/register`,
        {
          data: { name: "Test Owner", email, password: "correct-horse-12" },
        },
      );
      expect(registered.status()).toBe(201);

      await page.goto(`${text.prefix}/login`);
      await expectNoHorizontalOverflow(page);
      await page.getByLabel(text.email).fill(email);
      await page
        .getByLabel(text.password, { exact: true })
        .fill("wrong-password-1");
      await page
        .getByRole("button", {
          name: locale === "en" ? "Sign in" : "Giriş yap",
        })
        .click();

      await expect(page.getByText(text.invalidCredentials)).toBeVisible();
      await expect(page.getByText(/\[mock-backend\]/)).toHaveCount(0);
      await expect(page).toHaveURL(`${text.prefix}/login`);
    });

    test("429 shows the translated wait message from Retry-After", async ({
      page,
    }) => {
      await page.goto(`${text.prefix}/login`);
      await page.getByLabel(text.email).fill("ratelimited@example.test");
      await page
        .getByLabel(text.password, { exact: true })
        .fill("correct-horse-12");
      await page
        .getByRole("button", {
          name: locale === "en" ? "Sign in" : "Giriş yap",
        })
        .click();

      await expect(page.getByText(text.rateLimited)).toBeVisible();
    });

    test("account-created notice renders on the login page", async ({
      page,
    }) => {
      await page.goto(`${text.prefix}/login?notice=account-created`);
      await expect(page.getByText(text.accountCreated)).toBeVisible();
    });

    test("login can be completed with the keyboard only", async ({
      page,
      request,
    }) => {
      const email = uniqueEmail();
      const registered = await request.post(
        `${MOCK_BACKEND}/v1/auth/register`,
        {
          data: { name: "Test Owner", email, password: "correct-horse-12" },
        },
      );
      expect(registered.status()).toBe(201);

      await page.goto(`${text.prefix}/login`);
      await page
        .getByRole("heading", {
          name: locale === "en" ? "Sign in" : "Giriş yap",
        })
        .waitFor();
      // The form only renders after the restore attempt resolves
      // (signed-out), so wait for the email input before tabbing.
      await page.locator('input[autocomplete="email"]').waitFor();

      async function tabUntil(predicate: string) {
        for (let attempt = 0; attempt < 40; attempt += 1) {
          const matched = await page.evaluate((selector) => {
            const active = document.activeElement as HTMLElement | null;
            return active?.matches(selector) ?? false;
          }, predicate);
          if (matched) {
            return true;
          }
          await page.keyboard.press("Tab");
        }
        return false;
      }

      expect(await tabUntil('input[autocomplete="email"]')).toBe(true);
      await page.keyboard.type(email);
      expect(await tabUntil('input[autocomplete="current-password"]')).toBe(
        true,
      );
      await page.keyboard.type("correct-horse-12");
      expect(await tabUntil('button[type="submit"]')).toBe(true);
      await page.keyboard.press("Enter");

      await expect(page).toHaveURL(`${text.prefix}/signed-in`, {
        timeout: 15_000,
      });
      await expect(
        page.getByRole("heading", { name: text.signedInTitle }),
      ).toBeVisible({ timeout: 15_000 });
    });
  });
}
