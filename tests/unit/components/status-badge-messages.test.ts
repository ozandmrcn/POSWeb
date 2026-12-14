import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import en from "../../../messages/en.json";
import tr from "../../../messages/tr.json";

describe("StatusBadge messages", () => {
  it("has all five status labels in both locales", () => {
    for (const key of ["free", "occupied", "paid", "readonly", "error"]) {
      expect((en as any).StatusBadge[key]).toBeTruthy();
      expect((tr as any).StatusBadge[key]).toBeTruthy();
    }
  });

  it("labels differ between en and tr", () => {
    expect((en as any).StatusBadge.free).not.toBe((tr as any).StatusBadge.free);
  });
});

describe("components page", () => {
  it("has no hard-coded Status strings", () => {
    const src = readFileSync("src/app/[locale]/components/page.tsx", "utf8");
    expect(src).not.toMatch(/title="Status"/);
    expect(src).not.toMatch(/description="StatusBadge"/);
  });
});
