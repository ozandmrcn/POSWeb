import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";

describe("LocaleSwitcher keeps current path", () => {
  it("uses the current pathname instead of hard-coding /", () => {
    const src = readFileSync("src/components/locale-switcher.tsx", "utf8");
    expect(src).toContain("usePathname");
    expect(src).not.toMatch(/href="\/"/);
  });
});
