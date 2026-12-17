/*
 * Two-client realtime bill sync e2e (Web PLAN 5.4).
 *
 * Signs two independent browser contexts into the same seeded active
 * business (`realtime@demo.cafe` in tests/e2e/mock-backend.mjs), opens
 * `/en/tables` in both, and verifies that opening a bill on Client A
 * updates Client B's floor map from Free to Occupied via `/ws`
 * `bill.updated` without reloading—and that moving the bill to Table 2
 * frees Table 1 and occupies Table 2 on Client B (`previousTableId`).
 */
import { expect, test, type Page } from "@playwright/test";

async function signInAndOpenTables(page: Page) {
  await page.goto("/en/login");
  await page.getByLabel("Email").fill("realtime@demo.cafe");
  await page.getByRole("textbox", { name: "Password" }).fill("Demo!2345");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/en/signed-in");
  await page.goto("/en/tables");
  await expect(page.getByText("Table 1")).toBeVisible();
  await expect(page.getByText("Table 2")).toBeVisible();
}

test("two clients stay in sync via /ws bill.updated", async ({
  browser,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop",
    "Two-client realtime sync runs once on desktop project to avoid shared mock state races.",
  );

  const contextA = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
  const contextB = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });

  const pageA = await contextA.newPage();
  const pageB = await contextB.newPage();

  try {
    await signInAndOpenTables(pageA);
    await signInAndOpenTables(pageB);

    // Wait briefly for Socket.IO handshake on Client B before Client A mutates.
    await expect(pageB.getByText("Occupied")).toHaveCount(0);

    // Client A selects Table 1 and opens a bill.
    await pageA.getByRole("button", { name: /^Table 1\b/i }).click();
    const [openResponse] = await Promise.all([
      pageA.waitForResponse(
        (res) =>
          res.url().includes("/v1/bills") && res.request().method() === "POST",
      ),
      pageA.getByRole("button", { name: "Open bill" }).click(),
    ]);
    expect(openResponse.status()).toBe(201);
    const openedBill = (await openResponse.json()) as { id: string };

    // Client B sees Table 1 become Occupied without reloading.
    await expect(
      pageB.getByRole("button", { name: /^Table 1.*Occupied/i }),
    ).toBeVisible({ timeout: 10000 });

    // Move the bill from Table 1 to Table 2 via Client A's authenticated API
    // or UI; using Client A's page context fetch exercises the real move route
    // and broadcasts bill.updated with previousTableId = "table-1".
    await pageA.goto(`/en/bills?billId=${openedBill.id}`);
    await expect(pageA.getByRole("button", { name: /Move/i })).toBeVisible();
    await pageA.getByRole("button", { name: /Move/i }).click();
    await pageA.getByRole("button", { name: /^Table 2\b/i }).click();

    // Client B sees Table 1 Free and Table 2 Occupied without reloading.
    await expect(
      pageB.getByRole("button", { name: /^Table 1.*Free/i }),
    ).toBeVisible({ timeout: 10000 });
    await expect(
      pageB.getByRole("button", { name: /^Table 2.*Occupied/i }),
    ).toBeVisible({ timeout: 10000 });
  } finally {
    await contextA.close();
    await contextB.close();
  }
});
