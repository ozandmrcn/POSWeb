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
    expect(launcher).toContain("indicatorsOnly");
    expect(launcher).toContain('t("launcherTitle")');
    expect(launcher).not.toContain('key: "staffWorkspace"');
    // What an app needs is a permission; only the owner's apps go by role.
    expect(launcher).toContain('mayUser(me.data, "TABLES_READ")');
    expect(launcher).toContain('app.key === "qrMenus"');
    expect(launcher).toContain('return role === "OWNER";');
    expect(launcher).toContain('key: "settings"');
    expect(launcher).toContain('t("notificationsTitle")');
    expect(launcher).toContain('useTranslations("Notifications")');
    expect(launcher).not.toContain("notificationsEyebrow");
    expect(launcher).not.toContain("QuickAccessDialog");
    expect(launcher).not.toContain("quickAccess");
    expect(launcher).not.toContain('data-os-dock="true"');
  });

  test("keeps preview copy localized and out of the component", () => {
    // Hook names may say "Tables"; copy in quotes or markup may not.
    expect(launcher).not.toMatch(/["'>]Tables["'<]/);
    expect(launcher).not.toContain("System status");
    expect(en.DashboardOS.systemTitle).not.toBe(tr.DashboardOS.systemTitle);
    expect(en.DashboardOS.apps.tables.title).not.toBe(
      tr.DashboardOS.apps.tables.title,
    );
  });

  test("has a title and description for every launcher app", () => {
    const definitions = launcher.split("const APP_DEFINITIONS")[1]!;
    const keys = [
      ...definitions.split("\n];")[0]!.matchAll(/key: "(\w+)"/g),
    ].map((match) => match[1]!);
    expect(keys).toContain("orders");
    for (const messages of [en, tr]) {
      const apps: Record<string, { title?: string; description?: string }> =
        messages.DashboardOS.apps;
      for (const key of keys)
        expect(
          [apps[key]?.title, apps[key]?.description].every(Boolean),
          key,
        ).toBe(true);
    }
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
    // Phones scroll the page; the fixed workspace starts at md.
    expect(launcher).toContain("md:h-full md:overflow-hidden");
    expect(launcher).toContain(
      "md:overflow-hidden md:overscroll-contain lg:h-full lg:grid-cols-[minmax(0,1fr)_18rem]",
    );
  });

  test("lets the portrait launcher fill its available workspace", () => {
    expect(launcher).toContain("min-h-full text-foreground");
    expect(launcher).toContain(
      "grid w-full shrink-0 grid-cols-2 auto-rows-max gap-3",
    );
    expect(launcher).toContain("launcher-page-dot");
    // The swipe itself is tested in dashboard/use-page-swipe.
    expect(launcher).toContain("usePageSwipe");
    expect(launcher).not.toContain("mobileAppPages");
    expect(launcher).toContain("LauncherPager");
    expect(launcher).toContain("overflow-y-auto pr-1");
    expect(launcher).toContain("useDismissNotification");
    expect(launcher).toContain("launcherPreviousPage");
    expect(launcher).toContain("launcherNextPage");
    expect(launcher).toContain("function NotificationRail");
    expect(launcher).toContain('title={t("notificationsTitle")}');
    expect(launcher).toContain(
      'className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between lg:hidden"',
    );
    // The swipe itself is tested in features/requests/notification-row.
    expect(launcher).toContain("<NotificationRow");
    expect(launcher).toContain('mobile ? "size-12 rounded-2xl"');
    expect(launcher).toContain('mobile && "hidden"');
  });
});
