/*
 * Layout must not depend on the language. English clocks add "PM" and labels
 * have another length than the Turkish ones; both once pushed the launcher
 * below the fixed workspace, where it was cut off without a scrollbar.
 * Every test uses an evening time, the widest form of the English clock.
 */
import { expect, test, type Page } from "@playwright/test";
import { signInToFloor } from "./helpers";
import { expectNoHorizontalOverflow } from "./overflow";

const VIEWPORTS = {
  "phone-320": [
    { width: 320, height: 568 },
    { width: 390, height: 844 },
  ],
  "tablet-portrait": [
    { width: 768, height: 1024 },
    { width: 820, height: 1180 },
  ],
  "tablet-landscape": [
    { width: 1024, height: 768 },
    { width: 1180, height: 820 },
  ],
  desktop: [
    { width: 1280, height: 800 },
    { width: 1366, height: 768 },
    { width: 1440, height: 900 },
  ],
} as const;

async function useEveningClock(page: Page) {
  const evening = new Date();
  evening.setHours(22, 45, 0, 0);
  await page.clock.setFixedTime(evening);
}

// The mock backend has no staff endpoints, so these two screens get fixed
// answers in the browser. Only the layout is under test here.
const PERMISSIONS = ["TABLES_READ", "CATALOG_WRITE", "STOCK_READ"].map(
  (key) => ({
    key,
    group: "Tables",
    description: "Create, edit and activate products.",
  }),
);
const STAFF_ANSWERS: Record<string, unknown> = {
  "/v1/staff-members": {
    data: [
      {
        id: "staff-1",
        name: "Alexandra Cashier-Montgomery",
        email: "alexandra.cashier@example.test",
        role: "CASHIER",
        isActive: true,
        createdAt: "2026-01-01T10:00:00.000Z",
      },
    ],
    meta: { nextCursor: null, hasMore: false },
  },
  "/v1/permissions/catalog": { permissions: PERMISSIONS },
  "/v1/permissions/roles": { builtInRoles: [], customRoles: [] },
  "/v1/permissions/working-hours": {
    enabled: true,
    startTime: "09:00",
    endTime: "18:00",
    daysOfWeek: [1, 2, 3],
    timezone: "Europe/Istanbul",
  },
};

async function answerStaffRequests(page: Page) {
  await page.route(/\/v1\/(staff-members|permissions)/, async (route) => {
    const { pathname } = new URL(route.request().url());
    const role = pathname.match(/\/permissions\/roles\/(\w+)$/)?.[1];
    const json = role
      ? {
          role: role.toUpperCase(),
          permissions: ["TABLES_READ"],
          enforceWorkingHours: false,
          isCustomized: false,
        }
      : STAFF_ANSWERS[pathname];
    if (route.request().method() !== "GET" || !json) return route.continue();
    await route.fulfill({
      json,
      headers: {
        "access-control-allow-origin": new URL(page.url()).origin,
        "access-control-allow-credentials": "true",
      },
    });
  });
}

/** Visible texts and controls whose content is wider than their own box. */
const spillingTexts = (page: Page) =>
  page.locator("main:not([data-pos-os-loader])").evaluate((main) =>
    Array.from(
      main.querySelectorAll<HTMLElement>("h1, h2, h3, p, a, button, label"),
    )
      .filter((element) => getComputedStyle(element).display !== "inline")
      .filter((element) => element.scrollWidth > element.clientWidth + 1)
      .map((element) => element.textContent),
  );

for (const locale of ["en", "tr"] as const) {
  test(`staff and role permissions fit every width (${locale})`, async ({
    page,
  }, testInfo) => {
    await answerStaffRequests(page);
    await signInToFloor(
      page,
      "owner",
      `stf${locale}${testInfo.project.name.replaceAll("-", "")}`,
    );
    await page.goto(`/${locale}/staff`);
    await expect(
      page.getByText("Alexandra Cashier-Montgomery").first(),
    ).toBeVisible();
    await expectNoHorizontalOverflow(page);
    expect(await spillingTexts(page)).toEqual([]);

    await page.goto(`/${locale}/staff/permissions`);
    // The editor names each permission itself and shows one role at a time.
    await expect(page.getByRole("checkbox").first()).toBeVisible();
    // Each editor loads on its own; measure once all of them are there.
    await expect(page.locator("[data-pos-os-loader]")).toHaveCount(0);
    await expectNoHorizontalOverflow(page);
    expect(await spillingTexts(page)).toEqual([]);
  });

  test(`the dashboard fits its workspace (${locale})`, async ({
    page,
  }, testInfo) => {
    await useEveningClock(page);
    await signInToFloor(
      page,
      "owner",
      `fit${locale}${testInfo.project.name.replaceAll("-", "")}`,
    );
    await page.goto(`/${locale}/dashboard`);
    const home = page.locator('[data-pos-os-home="true"]');
    const clock = home.locator("header time");
    await expect(clock).toContainText("45");
    await expect(home.locator('a[href$="/tables"]:visible')).toHaveCount(1);

    const viewports =
      VIEWPORTS[testInfo.project.name as keyof typeof VIEWPORTS];
    for (const viewport of viewports) {
      await page.setViewportSize(viewport);
      // One line of text: the box is not much taller than the digits.
      const clockLines = await clock.evaluate(
        (element) =>
          element.getBoundingClientRect().height /
          parseFloat(getComputedStyle(element).fontSize),
      );
      expect(clockLines).toBeLessThan(2);
      await expectNoHorizontalOverflow(page);

      if (viewport.width < 768) {
        // Phones scroll the page, so nothing inside may cut the content.
        const notifications = home
          .locator('section[aria-labelledby="notifications-title"]:visible')
          .first();
        await notifications.getByRole("status").last().scrollIntoViewIfNeeded();
        await expect(notifications.getByRole("status").last()).toBeInViewport({
          ratio: 1,
        });
        continue;
      }
      // Polled because the page size and the card animation settle first.
      await expect
        .poll(() =>
          home
            .locator('section[aria-labelledby="pos-apps-title"]')
            .evaluate((element) => element.scrollHeight - element.clientHeight),
        )
        .toBeLessThanOrEqual(1);
    }
  });

  test(`settings labels keep a readable width (${locale})`, async ({
    page,
  }, testInfo) => {
    await signInToFloor(
      page,
      "owner",
      `set${locale}${testInfo.project.name.replaceAll("-", "")}`,
    );
    await page.goto(`/${locale}/settings`);
    const rows = page.locator("[data-order-unit]");
    await expect(rows.first()).toBeVisible();
    const spills = await rows.evaluateAll((elements) =>
      elements.flatMap((row) =>
        Array.from(row.querySelectorAll("span"))
          .filter((label) => label.scrollWidth > label.clientWidth + 1)
          .filter((label) => getComputedStyle(label).display === "block")
          .map((label) => label.textContent),
      ),
    );
    expect(spills).toEqual([]);
    await expectNoHorizontalOverflow(page);
  });
}
