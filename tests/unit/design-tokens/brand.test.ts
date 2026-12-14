import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";

describe("tokens brand section", () => {
  it("shows logo placeholder and empty-state illustration", () => {
    const src = readFileSync("src/app/[locale]/tokens/page.tsx", "utf8");
    expect(src).toContain("/brand/logo-placeholder.svg");
    expect(src).toContain("/brand/empty-cup.svg");
    expect(src).toContain("0.75rem");
  });
});
