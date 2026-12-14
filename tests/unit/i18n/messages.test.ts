/*
 * Guards the strings used by the localized placeholder page and switcher.
 * Key parity is covered by the real i18n:check script; this test ensures the
 * values that render are present and that language names stay recognizable.
 */
import { describe, expect, test } from "vitest";
import en from "../../../messages/en.json";
import tr from "../../../messages/tr.json";

describe("localized placeholder messages", () => {
  test.each([
    ["en", en],
    ["tr", tr],
  ] as const)("%s renders the required strings", (_locale, messages) => {
    expect(messages.HomePage.title.length).toBeGreaterThan(0);
    expect(messages.HomePage.description.length).toBeGreaterThan(0);
    expect(messages.LocaleSwitcher.label.length).toBeGreaterThan(0);
    expect(messages.LocaleSwitcher.languages.en).toBe("English");
    expect(messages.LocaleSwitcher.languages.tr).toBe("Türkçe");
  });
});
