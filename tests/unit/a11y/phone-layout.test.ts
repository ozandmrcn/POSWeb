/*
 * Source-level guards for phone layouts. Each one covers a mistake that looks
 * fine with short demo data and only breaks with real names, links and prices;
 * the geometry itself is measured in tests/e2e/phone-fit.spec.ts.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, test } from "vitest";

const root = resolve(process.cwd(), "src");
const read = (path: string) => readFileSync(join(root, path), "utf8");
const components = readdirSync(root, { recursive: true, encoding: "utf8" })
  .filter((path) => path.endsWith(".tsx"))
  .map((path) => path.replaceAll("\\", "/"));

describe("responsive grids", () => {
  test("always name their phone column", () => {
    /*
     * Without `grid-cols-*` the phone gets one implicit `auto` column, which
     * grows to the longest unbroken text inside it (even a truncated one) and
     * pushes the card out of the screen. `grid-cols-1` is minmax(0, 1fr).
     */
    const offenders = components.flatMap((path) =>
      [...read(path).matchAll(/"([^"\n]*)"/g)]
        .map((match) => match[1].split(/\s+/))
        .filter(
          (classes) =>
            classes.includes("grid") &&
            classes.some((name) => /^(sm|md|lg|xl):grid-cols-/.test(name)) &&
            !classes.some((name) => name.startsWith("grid-cols-")),
        )
        .map((classes) => `${path}: ${classes.join(" ")}`),
    );
    expect(offenders).toEqual([]);
  });
});

describe("data tables", () => {
  test("become labelled cards on phones", () => {
    const tables = components.filter(
      (path) =>
        path !== "components/ui/table.tsx" && read(path).includes("<table"),
    );
    expect(tables.length).toBeGreaterThan(0);
    for (const path of tables) {
      const source = read(path);
      const count = source.split("<table").length - 1;
      expect(source.split("stack-table").length - 1, path).toBe(count);
      expect(source, path).toContain("data-label={t(");
    }
  });
});

describe("camera cutouts", () => {
  test("move a surface down only by what its own padding does not cover", () => {
    expect(read("app/globals.css")).toContain(
      "--cutout-top: max(0px, env(safe-area-inset-top, 0px) - 1rem)",
    );
  });

  test.each([
    "components/layout/app-shell.tsx",
    "components/layout/admin-shell.tsx",
    "components/layout/marketing-header.tsx",
    "features/bills/components/payment-workspace.tsx",
    "features/qr-menus/components/public-qr-menu-page-content.tsx",
  ])("%s keeps clear of the camera", (path) => {
    expect(read(path)).toContain("pt-cutout");
  });
});
