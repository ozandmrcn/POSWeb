/*
 * Verifies the language switcher keeps the current page (and query string)
 * instead of sending the user to the home page of the other locale.
 */
import { test, expect } from "@playwright/test";

test("switches /tr/pricing to /en/pricing keeping the query string", async ({
  page,
  context,
}) => {
  await page.goto("/tr/pricing?x=1");
  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en\/pricing\?x=1$/);
  const cookies = await context.cookies();
  const localeCookie = cookies.find((c) => c.name === "NEXT_LOCALE");
  expect(localeCookie?.value).toBe("en");
});

test("switches /en/features to /tr/features", async ({ page, context }) => {
  await page.goto("/en/features?x=1");
  await page.getByRole("link", { name: "Türkçe" }).click();
  await expect(page).toHaveURL(/\/tr\/features\?x=1$/);
  const cookies = await context.cookies();
  const localeCookie = cookies.find((c) => c.name === "NEXT_LOCALE");
  expect(localeCookie?.value).toBe("tr");
});
