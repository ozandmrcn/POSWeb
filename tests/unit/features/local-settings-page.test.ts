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
  test("hides dashboard quick access configuration on phones", () => {
    expect(source).toContain('className="hidden space-y-4 md:block"');
    expect(source).toContain("active:bg-primary/25 active:text-primary");
  });

  test("shows navbar settings before quick access without listing Settings itself", () => {
    expect(source.indexOf('id="navbar-settings-title"')).toBeLessThan(
      source.indexOf('id="quick-settings-title"'),
    );
    expect(source).not.toContain('{ key: "settings", icon: Settings2 }');
  });
});
