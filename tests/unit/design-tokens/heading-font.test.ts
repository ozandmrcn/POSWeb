import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";

describe("heading display font", () => {
  it("maps h1-h3 to font-heading in globals.css", () => {
    const css = readFileSync("src/app/globals.css", "utf8");
    expect(css).toContain("h1,");
    expect(css).toContain("h2,");
    expect(css).toContain("h3 {");
    expect(css).toContain("@apply font-heading");
  });
});
