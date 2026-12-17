/*
 * Contract test for the Tables workspace sticky detail pane (Web PLAN 5.1a).
 * Pins the responsive sticky positioning classes so single-column viewports
 * (< lg) keep the selected table pane reverse-sticky above the OS dock while
 * multi-column viewports (lg+) pin it at the top of its grid column without
 * stretching to the full table list height.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const TABLES_PAGE_CONTENT_PATH = resolve(
  process.cwd(),
  "src/features/tables/components/tables-page-content.tsx",
);

describe("TablesPageContent sticky detail pane", () => {
  it("keeps the detail pane reverse-sticky on < lg and top-sticky on lg+", () => {
    const source = readFileSync(TABLES_PAGE_CONTENT_PATH, "utf8");
    const asideMatch = source.match(
      /<aside\s+data-tables-detail-pane="true"[\s\S]*?className="([^"]+)"/,
    );

    expect(asideMatch).not.toBeNull();
    const classes = asideMatch![1].split(/\s+/);

    // Single-column (< lg): reverse sticky directly above the bottom OS dock.
    expect(classes).toContain("sticky");
    expect(classes).toContain("bottom-0");
    expect(classes).toContain("min-w-0");
    expect(classes).toContain("max-h-[45dvh]");
    expect(classes).toContain("overflow-y-auto");

    // Multi-column (lg+): top sticky with self-start so grid stretch does not disable stickiness.
    expect(classes).toContain("lg:top-6");
    expect(classes).toContain("lg:bottom-auto");
    expect(classes).toContain("lg:self-start");
    expect(classes).toContain("lg:max-h-none");
    expect(classes).toContain("lg:overflow-visible");
  });
});
