/*
 * Shared helpers for the e2e specs.
 * openMobileMenuIfNeeded opens the marketing mobile menu on phone viewports
 * (below the md breakpoint) and waits for it to be visible.
 */
import { expect, type APIRequestContext, type Page } from "@playwright/test";

const MD_BREAKPOINT = 768;

export async function openMobileMenuIfNeeded(page: Page): Promise<void> {
  const viewport = page.viewportSize();
  if (!viewport || viewport.width >= MD_BREAKPOINT) {
    return;
  }

  const menuButton = page.locator(
    'button[aria-controls="marketing-mobile-menu"]',
  );
  const mobileNav = '[data-marketing-nav="mobile"]';
  await menuButton.waitFor({ state: "attached", timeout: 5000 });
  await menuButton.waitFor({ state: "visible", timeout: 5000 });
  // The menu button is a React toggle: a click that lands before hydration
  // is lost, but clicking again once the panel is open would close it.
  // Check visibility before every click and only retry while closed.
  for (let attempt = 0; attempt < 10; attempt++) {
    if (await page.locator(mobileNav).isVisible()) {
      return;
    }
    await menuButton.click();
    try {
      await page.waitForSelector(mobileNav, {
        state: "visible",
        timeout: 1_000,
      });
      return;
    } catch {
      // The click was lost before hydration; loop and click again.
    }
  }
  await page.waitForSelector(mobileNav, { state: "visible", timeout: 5_000 });
}

/*
 * Parallel specs share one mock business, so another spec's counter bill may
 * already be selected and a visible "Counter" heading proves nothing. Wait
 * until the URL selects the bill this click created.
 */
/*
 * Floor specs: every key is a private cafe in the mock backend with "Table 1",
 * "Table 2", "Table 20" and "Terrace corner 4" (tests/e2e/mock-floor.mjs).
 */
const MOCK_ORIGIN = `http://localhost:${process.env.MOCK_BACKEND_PORT ?? 3199}`;
const WEB_ORIGIN = `http://localhost:${process.env.E2E_PORT ?? 3001}`;
const DEMO_PASSWORD = "Demo!2345";
type FloorRole =
  "owner" | "cashier" | "waiter" | "areas" | "nolink" | "manager";

const floorEmail = (role: FloorRole, key: string) =>
  `floor.${role}.${key}@demo.cafe`;

/** Table id of the floor, by position (1 to 4). */
export const floorTable = (key: string, position: number) =>
  `${key}-t${position}`;

/*
 * Signs in through the app's own login route instead of the form. The browser
 * gets the same httpOnly refresh cookie, and the next `page.goto` restores the
 * session from it, exactly as a reload does. This saves two page loads per test.
 * The forms themselves are covered by auth.spec.ts and admin-shell.spec.ts.
 *
 * The page stays where it was: navigate to the screen under test afterwards.
 */
async function requestLogin(
  page: Page,
  path: string,
  email: string,
  password: string,
): Promise<void> {
  const response = await page.request.post(`${WEB_ORIGIN}${path}`, {
    // The route refuses requests that do not come from our own origin.
    headers: { Origin: WEB_ORIGIN },
    data: { email, password },
  });
  expect(response.status(), `sign-in of ${email}`).toBe(200);
}

/** Owner of the shared mock cafe, unless another account is given. */
export const signIn = (page: Page, email = "realtime@demo.cafe") =>
  requestLogin(page, "/api/auth/login", email, DEMO_PASSWORD);

export const signInAsAdmin = (page: Page) =>
  requestLogin(
    page,
    "/api/admin/auth/login",
    "admin@pos.example",
    "Admin!2345",
  );

export const signInToFloor = (page: Page, role: FloorRole, key: string) =>
  signIn(page, floorEmail(role, key));

/** Another device of the same cafe, talking to the backend directly. */
export async function floorDevice(request: APIRequestContext, key: string) {
  const login = await request.post(`${MOCK_ORIGIN}/v1/auth/login`, {
    data: { email: floorEmail("owner", key), password: DEMO_PASSWORD },
  });
  const { accessToken } = (await login.json()) as { accessToken: string };
  const headers = { Authorization: `Bearer ${accessToken}` };
  const post = async (path: string, data: object, version?: number) => {
    const response = await request.post(`${MOCK_ORIGIN}${path}`, {
      headers: {
        ...headers,
        "Idempotency-Key": crypto.randomUUID(),
        ...(version === undefined ? {} : { "If-Match": String(version) }),
      },
      data,
    });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  return {
    /** Opens a bill with `teas` teas of 52 lira each. */
    order: async (position: number, teas: number) => {
      const bill = await post("/v1/bills", {
        tableId: floorTable(key, position),
      });
      return post(`/v1/bills/${bill.id}/items`, {
        productId: "product-e2e-tea",
        quantity: teas,
      });
    },
    /** Adds an area with the given tables and answers its id. */
    area: async (name: string, positions: number[]): Promise<string> => {
      const { id } = await post("/v1/table-areas", { name });
      if (positions.length > 0)
        await post("/v1/table-areas/assign", {
          areaId: id,
          tableIds: positions.map((position) => floorTable(key, position)),
        });
      return id;
    },
    renameArea: async (areaId: string, name: string) => {
      const response = await request.patch(
        `${MOCK_ORIGIN}/v1/table-areas/${areaId}`,
        { headers, data: { name } },
      );
      expect(response.ok()).toBe(true);
    },
    addTea: (billId: string) =>
      post(`/v1/bills/${billId}/items`, {
        productId: "product-e2e-tea",
        quantity: 1,
      }),
    pay: (billId: string, amountKurus: number) =>
      post(`/v1/bills/${billId}/payments`, { method: "CARD", amountKurus }),
    transfer: (
      source: { id: string; version: number },
      target: { id: string; version: number },
    ) =>
      post(
        `/v1/bills/${source.id}/merge`,
        { targetBillId: target.id, targetVersion: target.version },
        source.version,
      ),
    link: (
      positions: [number, ...number[]],
      bills: { id: string; version: number }[],
    ) =>
      post("/v1/table-groups", {
        tableId: floorTable(key, positions[0]),
        tableIds: positions.slice(1).map((item) => floorTable(key, item)),
        billVersions: bills.map((bill) => ({
          billId: bill.id,
          version: bill.version,
        })),
      }),
  };
}
