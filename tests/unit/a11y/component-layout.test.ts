/*
 * Guards the component and layout accessibility contract from PLAN.md item 1.4:
 * touch-target floors, no horizontal overflow at the 320px floor, long Turkish
 * text that wraps instead of overflowing, and visible focus for keyboard users.
 * These are source-level guards because the project has no DOM test environment
 * (jsdom/happy-dom are not yet approved); DOM-level checks land with Playwright
 * in item 1.5.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";

const read = (relativePath: string) =>
  readFileSync(resolve(process.cwd(), relativePath), "utf8");

const interactivePrimitives = [
  "src/components/ui/button.tsx",
  "src/components/ui/input.tsx",
  "src/components/ui/select.tsx",
  "src/components/ui/textarea.tsx",
  "src/components/ui/field.tsx",
  "src/components/ui/toast.tsx",
];

describe("keyboard focus is visible on every interactive primitive", () => {
  for (const file of interactivePrimitives) {
    test(`${file} exposes a focus-visible ring`, () => {
      expect(read(file)).toContain("focus-visible");
    });
  }
});

describe("layout shells keep content inside the 320px floor", () => {
  test("app shell uses min-w-0 and safe-area padding", () => {
    const source = read("src/components/layout/app-shell.tsx");
    expect(source).toContain("min-w-0");
    expect(source).toContain("pb-safe");
    expect(source).toContain("overflow-x-hidden overflow-y-auto");
  });

  test("alerts let long status copy wrap inside the available width", () => {
    const source = read("src/components/ui/alert.tsx");
    expect(source).toContain("min-w-0 max-w-full");
    expect(source).toContain("grid-cols-[auto_minmax(0,1fr)]");
    expect(source).toContain("min-w-0 break-words");
  });

  test("dashboard status and navbar settings expose touch-friendly controls", () => {
    const dashboard = read("src/features/dashboard/components/pos-os-home.tsx");
    const settings = read(
      "src/features/settings/components/local-settings-page.tsx",
    );
    expect(dashboard).toContain("SystemStatusPanel");
    expect(dashboard).toContain("notifications-title");
    expect(settings).toContain("onMoveByOffset");
    expect(settings).toContain("size-11 place-items-center");
  });

  test("bill item rows stack their total below the product controls on phones", () => {
    const bills = read("src/features/bills/components/bills-page-content.tsx");
    expect(bills).toContain(
      "flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center",
    );
    expect(bills).toContain("flex min-w-0 flex-wrap items-center gap-2");
  });

  test("admin chip nav scrolls inside its own container", () => {
    const source = read("src/components/layout/admin-shell.tsx");
    expect(source).toContain("overflow-x-auto");
  });

  test("marketing header keeps the mobile menu full width", () => {
    const source = read("src/components/layout/marketing-header.tsx");
    expect(source).toContain("w-full");
    expect(source).toContain("min-w-0");
  });
});

describe("long Turkish strings wrap instead of overflowing", () => {
  test("responsive table and shells use min-w-0 for text containers", () => {
    expect(read("src/components/responsive-table.tsx")).toContain("min-w-0");
    expect(read("src/components/layout/app-shell.tsx")).toContain("min-w-0");
  });

  test("Turkish marketing pricing label is longer than English", () => {
    const en = JSON.parse(read("messages/en.json"));
    const tr = JSON.parse(read("messages/tr.json"));
    expect(tr.MarketingShell.nav.pricing.length).toBeGreaterThan(
      en.MarketingShell.nav.pricing.length,
    );
  });
});
