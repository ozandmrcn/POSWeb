/*
 * Guards the session-center layout contract for short phone viewports. The
 * authenticated shell owns the viewport; this page must provide a bounded,
 * scrollable workspace for its stacked business and session cards.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";

const source = readFileSync(
  resolve(
    process.cwd(),
    "src/features/auth/components/signed-in-placeholder.tsx",
  ),
  "utf8",
);

describe("signed-in session center", () => {
  test("keeps the mobile workspace vertically reachable", () => {
    expect(source).toContain("min-h-full");
    expect(source).toContain("overflow-y-auto");
    expect(source).toContain("overscroll-contain");
    expect(source).toContain("safe-area-inset-bottom");
    expect(source).not.toContain('className="flex h-full');
  });
});
