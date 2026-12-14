import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";
import en from "../../../messages/en.json";
import tr from "../../../messages/tr.json";

type Msg = { StatusBadge: Record<string, string> };

describe("StatusBadge messages", () => {
  it("has all five status labels in both locales", () => {
    const e = en as Msg;
    const t = tr as Msg;
    for (const key of ["free", "occupied", "paid", "readonly", "error"]) {
      expect(e.StatusBadge[key]).toBeTruthy();
      expect(t.StatusBadge[key]).toBeTruthy();
    }
  });

  it("labels differ between en and tr", () => {
    const e = en as Msg;
    const t = tr as Msg;
    expect(e.StatusBadge.free).not.toBe(t.StatusBadge.free);
  });
});

describe("components page", () => {
  it("has no hard-coded Status strings", () => {
    const src = readFileSync("src/app/[locale]/components/page.tsx", "utf8");
    expect(src).not.toMatch(/title="Status"/);
    expect(src).not.toMatch(/description="StatusBadge"/);
  });
});
