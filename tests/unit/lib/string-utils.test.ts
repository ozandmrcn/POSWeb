/*
 * Unit test for the Turkish-insensitive normalization/matching utilities
 * (PLAN item 6.3). It proves the mock and any client-side filtering fold
 * Turkish diacritics and dotted/dotless I, so queries like "çay",
 * "Çay" or "cay" behave identically.
 */
import { describe, expect, test } from "vitest";
import {
  normalizeTurkishText,
  turkishInsensitiveMatch,
} from "@/lib/string-utils";

describe("normalizeTurkishText", () => {
  test("folds Turkish diacritics to ASCII", () => {
    expect(normalizeTurkishText("Çay")).toBe("cay");
    expect(normalizeTurkishText("Türk Kahvesi")).toBe("turk kahvesi");
    expect(normalizeTurkishText("şekerli")).toBe("sekerli");
  });

  test("folds dotted and dotless I", () => {
    expect(normalizeTurkishText("İstanbul")).toBe("istanbul");
    expect(normalizeTurkishText("Isparta")).toBe("isparta");
  });

  test("collapses non-alphanumeric runs to single spaces and trims", () => {
    expect(normalizeTurkishText("  foo---bar baz  ")).toBe("foo bar baz");
  });
});

describe("turkishInsensitiveMatch", () => {
  test("matches ignoring case, diacritics and Turkish I variants", () => {
    expect(turkishInsensitiveMatch("Çay", "cay")).toBe(true);
    expect(turkishInsensitiveMatch("Çay", "Çay")).toBe(true);
    expect(turkishInsensitiveMatch("Çay", "çay")).toBe(true);
    expect(turkishInsensitiveMatch("Çay", "cay ".trim())).toBe(true);
  });

  test("prefix and contains also match", () => {
    expect(turkishInsensitiveMatch("Latte", "lat")).toBe(true);
    expect(turkishInsensitiveMatch("Latte", "atte")).toBe(true);
    expect(turkishInsensitiveMatch("Latte", "mocha")).toBe(false);
  });

  test("an empty query matches everything", () => {
    expect(turkishInsensitiveMatch("Latte", "")).toBe(true);
    expect(turkishInsensitiveMatch("Latte", "   ")).toBe(true);
  });
});
