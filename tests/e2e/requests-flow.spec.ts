/* Table-request workspace flow against the deterministic mock backend. */
import { expect, test, type Page } from "@playwright/test";

/*
 * The shared mock is stateless for requests, so the spec keeps one request in
 * memory: accepting it must move it out of the default Pending queue.
 */
async function routeOneRequest(page: Page) {
  const request = {
    id: "request-flow-1",
    tableId: "table-e2e-1",
    billId: null,
    type: "SERVICE",
    status: "PENDING",
    note: "Water, please",
    items: null,
    createdByUserId: "user-e2e-1",
    handledByUserId: null,
    rejectionReason: null,
    version: 1,
    createdAt: "2026-01-01T10:00:00.000Z",
    acceptedAt: null,
    completedAt: null,
    rejectedAt: null,
    cancelledAt: null,
  };
  await page.route("**/v1/table-requests**", async (route) => {
    const incoming = route.request();
    const url = new URL(incoming.url());
    if (incoming.method() === "GET") {
      const status = url.searchParams.get("status");
      const data = !status || status === request.status ? [request] : [];
      await route.fulfill({
        json: { data, meta: { nextCursor: null, hasMore: false } },
      });
      return;
    }
    if (url.pathname.endsWith(`/${request.id}/accept`)) {
      expect(incoming.headers()["if-match"]).toContain("1");
      request.status = "ACCEPTED";
      request.version = 2;
      await route.fulfill({ json: request });
      return;
    }
    await route.continue();
  });
}

test("staff can review and handle a table request in its own workspace", async ({
  page,
}) => {
  await routeOneRequest(page);
  await page.goto("/en/login");
  await page.getByLabel("Email").fill("realtime@demo.cafe");
  await page.getByRole("textbox", { name: "Password" }).fill("Demo!2345");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/en/dashboard");
  await page.goto("/en/requests");

  await expect(page.getByRole("heading", { name: "Requests" })).toBeVisible();
  await expect(page.getByText("Water, please")).toBeVisible();
  await page.getByRole("button", { name: "Accept" }).click();
  await expect(page.getByText("Water, please")).toHaveCount(0);

  await page.getByLabel("Status").selectOption("ACCEPTED");
  const card = page.getByRole("article").filter({ hasText: "Water, please" });
  await expect(card.getByText("Accepted")).toBeVisible();
});
