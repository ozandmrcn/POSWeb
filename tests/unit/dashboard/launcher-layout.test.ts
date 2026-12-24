/* The launcher scales its cards first and pages them second; it never scrolls. */
import { describe, expect, test } from "vitest";
import {
  CARD_HEIGHT_REM,
  CARD_WIDTH_REM,
  getLauncherLayout,
} from "@/features/dashboard/launcher-layout";

const area = (width: number, height: number, rem = 16) => ({
  windowWidth: 1280,
  width,
  height,
  rem,
});

describe("getLauncherLayout", () => {
  test("keeps the phone page sizes whatever the area is", () => {
    const phone = { width: 0, height: 0, rem: 16 };
    expect(getLauncherLayout({ ...phone, windowWidth: 320 }, 11).pageSize).toBe(
      4,
    );
    expect(getLauncherLayout({ ...phone, windowWidth: 700 }, 11).pageSize).toBe(
      6,
    );
  });

  test("shows every app at the largest size on a huge screen", () => {
    const layout = getLauncherLayout(area(2000, 1200), 11);
    expect(layout.scale).toBe(1.25);
    expect(layout.pageSize).toBeGreaterThanOrEqual(11);
  });

  test("shrinks the cards to keep every app on one page", () => {
    const large = getLauncherLayout(area(900, 540), 11);
    const small = getLauncherLayout(area(900, 420), 11);
    expect(small.scale).toBeLessThan(large.scale);
    expect(small.pageSize).toBeGreaterThanOrEqual(11);
  });

  test("moves apps to the next page only below the readable size", () => {
    const layout = getLauncherLayout(area(660, 230), 11);
    expect(layout.pageSize).toBeLessThan(11);
    expect(layout.scale).toBeGreaterThanOrEqual(0.75);
  });

  test.each([16, 20])("always fits the area with a %i px root", (rem) => {
    for (let width = 400; width <= 2000; width += 100) {
      for (let height = 180; height <= 1200; height += 20) {
        const { pageSize, columns, scale } = getLauncherLayout(
          area(width, height, rem),
          11,
        );
        const rows = pageSize / columns;
        const pager = pageSize < 11 ? 3.5 : 0;
        expect(
          (columns * CARD_WIDTH_REM * scale + columns - 1) * rem,
        ).toBeLessThanOrEqual(width);
        expect(
          (rows * CARD_HEIGHT_REM * scale + rows - 1 + pager) * rem,
        ).toBeLessThanOrEqual(height);
      }
    }
  });
});
