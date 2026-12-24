/*
 * The browser tab, home-screen and installed-app icons must show the same brand
 * mark as the headers, and every icon address the app announces must exist.
 */
import { existsSync, readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { UtensilsCrossed } from "lucide-react";
import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";

const icon = readFileSync("src/app/icon.svg", "utf8");

describe("app icons", () => {
  it("draws the header glyph in the default theme colors", () => {
    const glyph = renderToStaticMarkup(createElement(UtensilsCrossed));
    const paths = [...glyph.matchAll(/ d="([^"]+)"/g)].map((m) => m[1]);
    expect(paths.length).toBeGreaterThan(0);
    for (const path of paths) expect(icon).toContain(`d="${path}"`);

    const css = readFileSync("src/app/globals.css", "utf8");
    const dark = css.slice(css.search(/^\.dark \{/m));
    for (const token of ["--primary", "--primary-foreground"]) {
      const color = dark.match(new RegExp(`${token}: (#[0-9a-f]{6});`))?.[1];
      expect(color).toBeDefined();
      expect(icon).toContain(`"${color}"`);
    }
  });

  it("announces only icon files that exist", () => {
    const layout = readFileSync("src/app/[locale]/layout.tsx", "utf8");
    const announced = [
      ...[...layout.matchAll(/url: "(\/[^"]+)"/g)].map((m) => m[1]),
      ...(manifest().icons ?? []).map((entry) => entry.src),
    ];
    expect(announced).toContain("/favicon.ico");
    expect(announced).toContain("/apple-touch-icon.png");
    for (const path of announced) {
      expect(
        existsSync(`public${path}`) || existsSync(`src/app${path}`),
        path,
      ).toBe(true);
    }
  });
});
