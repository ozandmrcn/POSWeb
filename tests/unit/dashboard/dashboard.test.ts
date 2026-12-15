/*
 * Protects the dashboard handoff contract. The dashboard is intentionally a
 * server-rendered visual prototype until its backend endpoint is planned, so
 * this test guards the meaningful workspace sections and localized copy rather
 * than trying to turn preview data into a fake API test.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";
import en from "../../../messages/en.json";
import tr from "../../../messages/tr.json";

const page = readFileSync(
  resolve(process.cwd(), "src/app/[locale]/(app)/dashboard/page.tsx"),
  "utf8",
);

describe("POS operating-system dashboard", () => {
  test("keeps the command-center workspace sections", () => {
    expect(page).toContain('d("heroTitle")');
    expect(page).toContain('d("floorTitle")');
    expect(page).toContain('d("pulseTitle")');
    expect(page).toContain('d("actionsTitle")');
    expect(page).toContain("metricPreview");
    expect(page).toContain("tablePreview");
    expect(page).toContain("activityPreview");
  });

  test("keeps preview copy localized and out of the component", () => {
    expect(page).not.toContain("Terrace 01");
    expect(page).not.toContain("Order #1048 closed");
    expect(en.Dashboard.metrics.revenue.label).not.toBe(
      tr.Dashboard.metrics.revenue.label,
    );
    expect(en.Dashboard.tables.terrace.name).not.toBe(
      tr.Dashboard.tables.terrace.name,
    );
    expect(en.Dashboard.activity.orderClosed).not.toBe(
      tr.Dashboard.activity.orderClosed,
    );
  });

  test("uses the motion-safe reveal utility", () => {
    const globals = readFileSync(
      resolve(process.cwd(), "src/app/globals.css"),
      "utf8",
    );
    expect(globals).toContain("@utility dashboard-reveal");
    expect(globals).toContain("prefers-reduced-motion: reduce");
  });
});
