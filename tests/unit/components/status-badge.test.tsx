import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";

describe("StatusBadge source", () => {
  it("includes all five statuses with labels", () => {
    const src = readFileSync("src/components/ui/status-badge.tsx", "utf8");
    for (const s of ["free", "occupied", "paid", "readonly", "error"]) {
      expect(src).toContain(s);
    }
    expect(src).toContain("●");
  });
});
