// @vitest-environment jsdom
/* The status bar color follows the theme and reuses one meta tag. */
import { describe, expect, it } from "vitest";
import { applyThemeColor, THEME_BAR_COLORS } from "@/lib/theme";

describe("applyThemeColor", () => {
  it("creates the meta once and updates it", () => {
    applyThemeColor(true);
    applyThemeColor(false);

    const metas = document.querySelectorAll('meta[name="theme-color"]');
    expect(metas).toHaveLength(1);
    expect(metas[0]?.getAttribute("content")).toBe(THEME_BAR_COLORS.light);
  });
});
