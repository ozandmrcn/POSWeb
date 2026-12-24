/*
 * Guards the strings used by the localized placeholder page and switcher.
 * Key parity is covered by the real i18n:check script; this test ensures the
 * values that render are present and that language names stay recognizable.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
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

/*
 * Key parity cannot see a key that is missing from both files, and the launcher
 * builds its keys at run time, so the type check cannot either.
 */
describe("launcher copy", () => {
  const launcher = readFileSync(
    resolve(process.cwd(), "src/features/dashboard/components/pos-os-home.tsx"),
    "utf8",
  );
  const appKeys = [
    ...launcher.matchAll(/^ {4}key: "(\w+)",\n {4}href: /gm),
  ].map((match) => match[1]);

  test.each([
    ["en", en],
    ["tr", tr],
  ] as const)("%s names and describes every app", (_locale, messages) => {
    expect(appKeys).toContain("staffWorkspace");
    const apps: Record<string, { title?: string; description?: string }> =
      messages.DashboardOS.apps;
    expect(
      appKeys.filter((key) => !apps[key]?.title || !apps[key]?.description),
    ).toEqual([]);
  });
});
