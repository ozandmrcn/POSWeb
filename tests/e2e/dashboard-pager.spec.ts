/*
 * The dashboard never scrolls, neither as a page nor inside the app area. The
 * launcher cards keep one shape and scale with the window; apps that would
 * become unreadable move to the next page, whose buttons must never be cut off.
 */
import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";
import { expectNoHorizontalOverflow } from "./overflow";

// Laptop windows are much shorter than the screen: browser toolbars and the
// taskbar take 150 px or more.
const WINDOWS = [
  { width: 768, height: 1024 },
  { width: 820, height: 1180 },
  { width: 1024, height: 768 },
  { width: 1180, height: 820 },
  { width: 1024, height: 600 },
  { width: 1280, height: 800 },
  { width: 1280, height: 580 },
  { width: 1366, height: 625 },
  { width: 1440, height: 900 },
  { width: 1536, height: 700 },
  { width: 1920, height: 940 },
] as const;

test("the launcher scales its apps and never clips or scrolls", async ({
  page,
}) => {
  // The entry animation moves the cards, which would blur the measurements.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await signIn(page);
  await page.goto("/tr/dashboard");
  const area = page.locator('[data-launcher-area="true"]');
  const next = area.getByRole("button", { name: "Sonraki uygulama sayfası" });
  const previous = area.getByRole("button", {
    name: "Önceki uygulama sayfası",
  });

  const measure = () =>
    area.evaluate((element) => {
      const limit = element.getBoundingClientRect();
      const cards = [
        ...element.querySelectorAll('[aria-hidden="false"] > a'),
      ] as HTMLElement[];
      return {
        scrollers: [element, ...element.querySelectorAll("*")].filter((node) =>
          /auto|scroll/.test(getComputedStyle(node).overflowY),
        ).length,
        // Outside the area, or with content taller than the card.
        cutCards: cards.filter((card) => {
          const box = card.getBoundingClientRect();
          return (
            box.bottom > limit.bottom + 1 ||
            box.right > limit.right + 1 ||
            card.scrollHeight > card.clientHeight + 1
          );
        }).length,
        wrongShape: cards.filter(
          (card) =>
            Math.abs(card.offsetWidth / card.offsetHeight - 11.5 / 10) > 0.03,
        ).length,
      };
    });

  for (const size of WINDOWS) {
    await test.step(`${size.width}x${size.height}`, async () => {
      await page.setViewportSize(size);
      // The new size reaches the cards a few frames after the resize; without
      // this pause the old layout could be measured.
      await page.waitForTimeout(300);
      await expect
        .poll(measure)
        .toEqual({ scrollers: 0, cutCards: 0, wrongShape: 0 });
      if ((await next.count()) > 0) {
        // The ratio also counts what clipping ancestors hide.
        await expect(next).toBeInViewport({ ratio: 1 });
        await expect(previous).toBeInViewport({ ratio: 1 });
      }
      await expectNoHorizontalOverflow(page);
    });
  }

  // A large window shows every app, so there is nothing to page through.
  await page.setViewportSize({ width: 1920, height: 940 });
  await expect(next).toHaveCount(0);

  await page.setViewportSize({ width: 1024, height: 600 });
  await expect(next).toBeVisible();
  const cards = area.locator('[aria-hidden="false"] > a');
  const firstPage = await cards.allTextContents();
  await next.click();
  await expect(previous).toBeEnabled();
  expect(await cards.allTextContents()).not.toEqual(firstPage);
  await previous.click();
  await expect(previous).toBeDisabled();
  expect(await cards.allTextContents()).toEqual(firstPage);
});
