import { describe, it, expect } from "vitest";

function lum(hex: string) {
  hex = hex.replace("#", "");
  const r = parseInt(hex.slice(0, 2), 16) / 255;
  const g = parseInt(hex.slice(2, 4), 16) / 255;
  const b = parseInt(hex.slice(4, 6), 16) / 255;
  const f = (x: number) =>
    x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function ratio(a: string, b: string) {
  const l1 = lum(a),
    l2 = lum(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

describe("contrast (Option 1)", () => {
  it("text on primary light >= 4.5", () => {
    expect(ratio("#faf7f2", "#c2410c")).toBeGreaterThanOrEqual(4.5);
  });
  it("text on primary dark >= 4.5", () => {
    expect(ratio("#1f1a17", "#f97316")).toBeGreaterThanOrEqual(4.5);
  });
  it("status colors light >= 3", () => {
    for (const c of ["#15803d", "#c2410c", "#1d4ed8", "#6b6258", "#b91c1c"])
      expect(ratio(c, "#faf7f2")).toBeGreaterThanOrEqual(3);
  });
  it("status colors dark >= 3", () => {
    for (const c of ["#4ade80", "#f97316", "#60a5fa", "#a8a29e", "#f87171"])
      expect(ratio(c, "#1f1a17")).toBeGreaterThanOrEqual(3);
  });
});
