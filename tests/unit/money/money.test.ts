/*
 * Money formatting contract (item 1.3): integer kurus in, localized
 * currency text out, in the exact currency the API returned. Grouping and
 * decimal separators follow the display locale; non-integer amounts must
 * throw instead of being rounded silently.
 */
import { describe, expect, test } from "vitest";
import { formatMoney } from "@/lib/money";

describe("formatMoney", () => {
  test("formats kurus with en grouping for TRY", () => {
    expect(formatMoney(125050, "TRY", "en")).toContain("1,250.50");
  });

  test("formats kurus with tr grouping and decimal comma", () => {
    expect(formatMoney(125050, "TRY", "tr")).toContain("1.250,50");
  });

  test("formats zero and negative amounts", () => {
    expect(formatMoney(0, "TRY", "tr")).toContain("0,00");
    // Intl places the minus sign around the currency symbol per locale
    // (tr: "-₺5,00"), so assert the sign and the digits independently.
    expect(formatMoney(-500, "TRY", "tr")).toContain("5,00");
    expect(formatMoney(-500, "TRY", "tr").startsWith("-")).toBe(true);
    expect(formatMoney(-500, "TRY", "en")).toContain("5.00");
    expect(formatMoney(-500, "TRY", "en").startsWith("-")).toBe(true);
  });

  test("keeps the API currency instead of converting it", () => {
    expect(formatMoney(100, "USD", "en")).toContain("$");
  });

  test("rejects non-integer kurus instead of rounding money", () => {
    expect(() => formatMoney(10.5, "TRY", "en")).toThrow(RangeError);
    expect(() => formatMoney(Number.NaN, "TRY", "en")).toThrow(RangeError);
  });

  test("rejects a malformed currency code", () => {
    expect(() => formatMoney(100, "12", "en")).toThrow(RangeError);
  });
});
