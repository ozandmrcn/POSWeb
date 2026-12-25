/* Source-level guards for responsive local launcher settings visibility. */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";

const source = readFileSync(
  resolve(
    process.cwd(),
    "src/features/settings/components/local-settings-page.tsx",
  ),
  "utf8",
);

describe("local launcher settings", () => {
  test("does not expose dashboard quick access configuration", () => {
    expect(source).not.toContain("quickAccessSettingsTitle");
    expect(source).not.toContain("quickAccessApps");
    // Order changes by dragging (owner request); the arrow buttons are gone.
    expect(source).toContain("useDragReorder");
  });

  test("shows navbar settings without listing Settings itself", () => {
    expect(source).toContain('id="navbar-settings-title"');
    expect(source).not.toContain('id="quick-settings-title"');
    expect(source).not.toContain('{ key: "settings", icon: Settings2 }');
  });
});
