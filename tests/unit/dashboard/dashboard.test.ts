/*
 * Protects the dashboard handoff contract. The dashboard is intentionally a
 * client launcher until its backend endpoint is planned, so this test guards
 * the operating-system surface and localized copy rather than turning preview
 * data into a fake API test.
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
const launcher = readFileSync(
  resolve(process.cwd(), "src/features/dashboard/components/pos-os-home.tsx"),
  "utf8",
);

describe("POS operating-system dashboard", () => {
  test("keeps the command-center workspace sections and delegates dock to AppShell", () => {
    expect(page).toContain("<PosOsHome />");
    expect(launcher).toContain('data-pos-os-home="true"');
    expect(launcher).toContain("SystemStatusPanel");
    expect(launcher).toContain('t("launcherTitle")');
    expect(launcher).toContain('key: "staffWorkspace"');
    expect(launcher).toContain('role === "CASHIER" || role === "WAITER"');
    expect(launcher).toContain('app.key === "qrMenus"');
    expect(launcher).toContain(
      'role === "OWNER" || role === "CASHIER" || role === "WAITER"',
    );
    expect(launcher).toContain('key: "settings"');
    expect(launcher).toContain("QuickAccessDialog");
    expect(launcher).toContain('t("quickAccessButton")');
    expect(launcher).toContain("saveLocalLauncherSettings");
    expect(launcher).toContain("moveQuickAccess");
    expect(launcher).toContain("moveQuickAccessByOffset");
    expect(launcher).toContain('if (key === "settings") return;');
    expect(launcher).toContain(
      'if (app === "settings" || target === "settings") return;',
    );
    expect(launcher).toContain('const pinned = key === "settings";');
    expect(launcher).toContain('t("moveUp"');
    expect(launcher).toContain('t("moveDown"');
    expect(launcher).toContain('t("quickAccessEmpty")');
    expect(launcher).toContain("max-h-[calc(100dvh-2rem)] overflow-y-auto");
    expect(launcher).toContain("shrink-0 whitespace-nowrap");
    expect(launcher).toContain('className="mt-6 grid gap-2 lg:grid-cols-2"');
    expect(launcher).toContain("max-w-3xl min-w-0 max-h-[calc(100dvh-2rem)]");
    expect(launcher).toContain(
      "whitespace-nowrap text-sm text-muted-foreground",
    );
    expect(launcher).toContain("active:bg-primary/25 active:text-primary");
    expect(launcher).not.toContain('data-os-dock="true"');
  });

  test("keeps preview copy localized and out of the component", () => {
    expect(launcher).not.toContain("Tables");
    expect(launcher).not.toContain("System status");
    expect(en.DashboardOS.systemTitle).not.toBe(tr.DashboardOS.systemTitle);
    expect(en.DashboardOS.apps.tables.title).not.toBe(
      tr.DashboardOS.apps.tables.title,
    );
  });

  test("uses short EN/TR labels in both dashboard header layouts", () => {
    expect(launcher.match(/<LocaleSwitcher shortLabels \/>/g)).toHaveLength(2);
  });

  test("uses the motion-safe reveal utility", () => {
    const globals = readFileSync(
      resolve(process.cwd(), "src/app/globals.css"),
      "utf8",
    );
    expect(globals).toContain(".pos-os-wallpaper");
    expect(globals).toContain(".pos-os-app-card");
    expect(globals).toContain(".pos-os-scrollbar");
    expect(globals).toContain("prefers-reduced-motion: reduce");
  });

  test("keeps the launcher inside the fixed OS viewport", () => {
    expect(launcher).toContain("min-h-full overflow-visible");
    expect(launcher).toContain("md:overflow-y-auto");
    expect(launcher).toContain("lg:h-full lg:grid-cols-[minmax(0,1fr)_18rem]");
    expect(launcher).toContain("lg:overflow-hidden");
  });

  test("lets the portrait launcher fill its available workspace", () => {
    expect(launcher).toContain("flex min-h-full w-full");
    expect(launcher).toContain(
      "grid grid-cols-2 auto-rows-max gap-3 overscroll-contain md:hidden",
    );
    expect(launcher).toContain("visibleApps.map((app, index)");
    expect(launcher).not.toContain("mobileAppPages");
    expect(launcher).not.toContain("launcherPage");
    expect(launcher).toContain('mobile && "size-12"');
    expect(launcher).toContain('mobile && "hidden"');
  });
});
