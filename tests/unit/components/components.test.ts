/*
 * Guards the core-component contract from PLAN.md item 1.3: shadcn
 * primitives adapted to the 44/48px touch tokens and the 16px input floor,
 * dialog/drawer bottom-sheet-on-phone behavior, localized close labels
 * instead of hard-coded English, and message parity for the showcase.
 * A later default-size regression must fail here, not at the counter.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";
import en from "../../../messages/en.json";
import tr from "../../../messages/tr.json";

const read = (relativePath: string) =>
  readFileSync(resolve(process.cwd(), relativePath), "utf8");

const button = read("src/components/ui/button.tsx");
const input = read("src/components/ui/input.tsx");
const select = read("src/components/ui/select.tsx");
const dialog = read("src/components/ui/dialog.tsx");
const drawer = read("src/components/ui/drawer.tsx");
const toastUi = read("src/components/ui/toast.tsx");
const textarea = read("src/components/ui/textarea.tsx");

describe("touch-target floors in primitives", () => {
  test("button sizes never drop below h-11", () => {
    expect(button).toContain('"h-11 gap-1.5 px-4');
    expect(button).toContain("h-12");
    expect(button).toContain('icon: "size-11"');
    expect(button).toContain('"icon-lg": "size-12"');
    // Quoted class fragments only: the header comment legitimately mentions
    // the upstream h-8/h-9 values this file deviates from.
    expect(button).not.toContain('"h-8 ');
    expect(button).not.toContain('"h-9 ');
    expect(button).not.toContain('"size-8"');
    expect(button).not.toMatch(/"(icon-xs|icon-sm)":/);
  });

  test("input and textarea stay at the 16px floor", () => {
    expect(input).toContain("h-11");
    expect(input).toContain("text-base");
    expect(input).not.toMatch(/"[^"\n]*md:text-sm/);
    expect(textarea).toContain("text-base");
    expect(textarea).not.toMatch(/"[^"\n]*md:text-sm/);
  });

  test("select trigger and options stay at least 44px", () => {
    expect(select).toContain("data-[size=default]:h-11");
    expect(select).toContain("min-h-11");
    expect(select).toContain("text-base");
    expect(select).not.toContain("data-[size=default]:h-8");
  });
});

describe("dialog and drawer placement", () => {
  test("dialog is a bottom sheet on phones and centered from md", () => {
    expect(dialog).toContain("inset-x-0 bottom-0");
    expect(dialog).toContain("md:left-1/2");
    expect(dialog).toContain("md:top-1/2");
    expect(dialog).toContain("md:-translate-x-1/2");
    expect(dialog).toContain("md:max-w-lg");
    expect(dialog).toContain("env(safe-area-inset-bottom");
  });

  test("drawer centers horizontally from md with safe-area padding", () => {
    expect(drawer).toContain("md:mx-auto");
    expect(drawer).toContain("md:max-w-lg");
    expect(drawer).toContain("env(safe-area-inset-bottom");
  });
});

describe("localized accessible names", () => {
  test("no hard-coded English close labels remain in dialog or toast", () => {
    expect(dialog).not.toContain(">Close<");
    expect(dialog).not.toContain("Close</span>");
    expect(dialog).toContain("closeLabel");
    expect(toastUi).not.toContain('aria-label="Close toast"');
    expect(toastUi).toContain("closeLabel");
    expect(toastUi).toContain('size="icon"');
  });

  test("toast viewport clears the phone bottom navigation", () => {
    expect(toastUi).toContain("bottom-20");
    expect(toastUi).toContain("md:bottom-4");
  });
});

describe("showcase messages", () => {
  test("keeps ComponentsPage keys in parity between en and tr", () => {
    const flatten = (value: unknown, prefix = ""): string[] =>
      typeof value === "object" && value !== null
        ? Object.entries(value).flatMap(([key, nested]) =>
            flatten(nested, prefix ? `${prefix}.${key}` : key),
          )
        : [prefix];
    expect(flatten(tr.ComponentsPage).sort()).toEqual(
      flatten(en.ComponentsPage).sort(),
    );
    expect(en.ComponentsPage.list.tableName).toBe("Table {number}");
    expect(tr.ComponentsPage.list.tableName).toBe("Masa {number}");
    expect(tr.ComponentsPage.select.description.length).toBeGreaterThan(
      en.ComponentsPage.select.description.length,
    );
  });
});
