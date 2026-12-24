/*
 * Screens must fit a phone with real data, not only with short demo names.
 *
 * The POS shell clips sideways overflow, so `expectNoHorizontalOverflow` (which
 * measures the document) cannot see a card that is cut off inside a screen. This
 * spec measures the content of the workspace itself, and checks that a camera
 * cutout moves a screen only a little.
 */
import { expect, test, type Page } from "@playwright/test";
import { signIn, signInToFloor } from "./helpers";
import { expectNoHorizontalOverflow } from "./overflow";

const LONG_NAME = "Hafta sonu serpme kahvaltı ve tatlı menüsü";

test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "phone-320", "sets its own viewports");
});

/** Right edges of visible elements that end outside the screen. */
async function expectNothingCutOff(page: Page) {
  const cutOff = await page.locator("#main-content").evaluate((workspace) => {
    const scrollsSideways = (element: Element) => {
      for (
        let parent = element.parentElement;
        parent && parent !== workspace;
        parent = parent.parentElement
      )
        if (getComputedStyle(parent).overflowX !== "visible") return true;
      return false;
    };
    return [...workspace.querySelectorAll("*")]
      .filter(
        (element) =>
          element.getBoundingClientRect().right > window.innerWidth + 1 &&
          !scrollsSideways(element),
      )
      .map((element) => `${element.tagName} ${element.className}`);
  });
  expect(cutOff).toEqual([]);
  await expectNoHorizontalOverflow(page);
}

test("a QR menu card with a long name and link fits the screen", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/tr/qr-menus");
  await page.getByRole("button", { name: "Menü oluştur" }).click();
  await page.getByLabel("Menü adı").fill(LONG_NAME);
  await page.getByRole("button", { name: "Menüyü kaydet" }).click();
  const card = page.getByRole("article").filter({ hasText: LONG_NAME }).first();
  await expect(card).toBeVisible();

  for (const [width, height] of [
    [320, 568],
    [360, 640],
    [412, 915],
  ] as const) {
    await page.setViewportSize({ width, height });
    await expectNothingCutOff(page);
    // A label that does not fit wraps instead of leaving its button.
    const spilling = await card
      .locator("button, a")
      .evaluateAll(
        (controls) =>
          controls.filter(
            (control) =>
              getComputedStyle(control).textOverflow !== "ellipsis" &&
              control.scrollWidth > control.clientWidth + 1,
          ).length,
      );
    expect(spilling).toBe(0);
  }
});

test("the product table is a list of labelled cards on a phone", async ({
  page,
}) => {
  await signIn(page);
  await page.goto("/tr/menu");
  const table = page.locator("table").last();
  await expect(table).toBeVisible();
  const box = await table.evaluate((element) => ({
    hidden:
      element.parentElement!.scrollWidth - element.parentElement!.clientWidth,
    label: getComputedStyle(
      element.querySelector("td[data-label]")!,
      "::before",
    ).content,
  }));
  expect(box.hidden).toBeLessThanOrEqual(0);
  expect(box.label).toBe('"Fiyat"');
  await expectNothingCutOff(page);

  // A tablet still gets a real table.
  await page.setViewportSize({ width: 768, height: 1024 });
  await expect(table).toHaveCSS("display", "table");
});

test("a camera cutout moves the screen down by a few pixels only", async ({
  page,
}) => {
  await signInToFloor(page, "owner", "cutout");
  await page.goto("/tr/tables");
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toBeVisible();
  const before = (await heading.boundingBox())!.y;

  // Chromium reports a 32 px cutout here, like a fullscreen Samsung A32.
  const devtools = await page.context().newCDPSession(page);
  await devtools.send("Emulation.setSafeAreaInsetsOverride", {
    insets: { top: 32 },
  });
  await expect
    .poll(async () => (await heading.boundingBox())!.y - before)
    .toBe(16);
  expect((await heading.boundingBox())!.y).toBeGreaterThan(32);
  await expectNothingCutOff(page);
});
