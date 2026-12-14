/*
 * Guards the design-token contract from PLAN.md item 1.1. The tokens in
 * globals.css are the single source of truth for every later screen, so a
 * changed breakpoint, a sub-16px body size, or a smaller touch target must
 * fail here instead of silently reflowing the POS layouts.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";
import en from "../../../messages/en.json";
import tr from "../../../messages/tr.json";

const globals = readFileSync(
  resolve(process.cwd(), "src/app/globals.css"),
  "utf8",
);
const layout = readFileSync(
  resolve(process.cwd(), "src/app/[locale]/layout.tsx"),
  "utf8",
);

function themeValue(name: string): string {
  const match = globals.match(new RegExp(`${name}:\\s*([^;]+);`));
  if (!match) throw new Error(`Missing token ${name} in globals.css`);
  return match[1].trim();
}

describe("structural design tokens", () => {
  test("locks the 4px spacing grid", () => {
    expect(themeValue("--spacing")).toBe("0.25rem");
  });

  test("uses exactly the Tailwind default breakpoints", () => {
    const found = [
      ...globals.matchAll(/--breakpoint-([\w-]+):\s*([^;]+);/g),
    ].map((match) => [match[1], match[2].trim()]);
    expect(found).toEqual([
      ["sm", "40rem"],
      ["md", "48rem"],
      ["lg", "64rem"],
      ["xl", "80rem"],
      ["2xl", "96rem"],
    ]);
  });

  test("keeps the type scale in rem with a 1rem body floor", () => {
    const sizes = [
      ...globals.matchAll(/--text-(?!.*--line-height)([\w-]+):\s*([^;]+);/g),
    ];
    expect(sizes.length).toBeGreaterThan(0);
    for (const [, , value] of sizes) {
      expect(value.trim()).toMatch(/rem$/);
    }
    expect(themeValue("--text-base")).toBe("1rem");
    expect(themeValue("--text-lg")).toBe("1.125rem");
  });

  test("sets 44px and 48px touch-target tokens in rem", () => {
    expect(themeValue("--touch-target")).toBe("2.75rem");
    expect(themeValue("--touch-target-primary")).toBe("3rem");
    expect(globals).toContain("@utility touch-target {");
    expect(globals).toContain("@utility touch-target-primary {");
    expect(globals).toContain("min-height: var(--touch-target);");
    expect(globals).toContain("min-height: var(--touch-target-primary);");
  });

  test("derives radii from the single --radius token", () => {
    expect(themeValue("--radius")).toBe("0.75rem");
    expect(globals).toContain("--radius-sm: calc(var(--radius) * 0.6);");
    expect(globals).toContain("--radius-lg: var(--radius);");
  });
});

describe("color and viewport tokens", () => {
  const colorTokens = [
    "background",
    "foreground",
    "card",
    "popover",
    "primary",
    "secondary",
    "muted",
    "accent",
    "destructive",
    "border",
    "input",
    "ring",
  ];

  function block(selector: string): string {
    const start = globals.indexOf(`${selector} {`);
    expect(start, selector).toBeGreaterThanOrEqual(0);
    const end = globals.indexOf("\n}", start);
    return globals.slice(start, end);
  }

  test.each(["light (:root)", "dark (.dark)"])(
    "defines the full semantic palette for %s",
    (label) => {
      const css = block(label.startsWith("dark") ? ".dark" : ":root");
      for (const token of colorTokens) {
        expect(css, `${label} --${token}`).toContain(`--${token}:`);
      }
    },
  );

  test("declares a color-scheme for native controls in both modes", () => {
    expect(block(":root")).toContain("color-scheme: light;");
    expect(block(".dark")).toContain("color-scheme: dark;");
  });

  test("keeps body and form text at or above 16px", () => {
    expect(globals).toContain(
      "@apply bg-background font-sans text-base text-foreground;",
    );
    expect(globals).toMatch(
      /input,\s*select,\s*textarea\s*\{\s*font-size: 1rem;/,
    );
  });

  test("provides safe-area utilities for every inset", () => {
    for (const utility of ["pt-safe", "pb-safe", "pl-safe", "pr-safe"]) {
      expect(globals).toContain(`@utility ${utility} {`);
    }
    for (const inset of ["top", "bottom", "left", "right"]) {
      expect(globals).toContain(`env(safe-area-inset-${inset}, 0px)`);
    }
  });

  test("keeps zoom allowed with viewport-fit=cover", () => {
    expect(layout).toContain('viewportFit: "cover"');
    expect(layout).toContain('width: "device-width"');
    expect(layout).not.toContain("maximumScale");
    expect(layout).not.toContain("userScalable");
  });
});

describe("tokens reference page", () => {
  const page = readFileSync(
    resolve(process.cwd(), "src/app/[locale]/tokens/page.tsx"),
    "utf8",
  );

  test("renders localized copy from the DesignTokens messages", () => {
    expect(page).toContain('getTranslations("DesignTokens")');
    expect(en.DesignTokens.title.length).toBeGreaterThan(0);
    expect(tr.DesignTokens.title.length).toBeGreaterThan(0);
    expect(Object.keys(en.DesignTokens).sort()).toEqual(
      Object.keys(tr.DesignTokens).sort(),
    );
    for (const section of [
      "breakpoints",
      "spacing",
      "type",
      "touch",
      "radii",
      "colors",
      "brand",
      "viewport",
    ] as const) {
      expect(Object.keys(en.DesignTokens[section]).sort()).toEqual(
        Object.keys(tr.DesignTokens[section]).sort(),
      );
    }
  });

  test("demonstrates dvh, safe-area, touch-target and dark utilities", () => {
    expect(page).toContain("min-h-dvh");
    expect(page).toContain("pb-safe");
    expect(page).toContain("touch-target");
    expect(page).toContain("touch-target-primary");
    expect(page).toContain('className="dark ');
  });

  test("keeps the demo input at the base text size without px utilities", () => {
    expect(page).toContain('htmlFor="token-input-demo"');
    expect(page).toContain("text-base");
    expect(page).not.toMatch(/[a-z]+-\d+px/);
    expect(page).not.toContain("style={{");
  });
});
