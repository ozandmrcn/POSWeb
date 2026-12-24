/*
 * Guards the layout-shell contract from PLAN.md item 1.2. The responsive
 * behavior of the marketing, app and admin shells is driven by breakpoint
 * classes and data markers in the shell components, so a dropped md:hidden,
 * a missing safe-area padding or a lost noindex must fail here instead of
 * being discovered only on a real tablet at the counter.
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";
import en from "../../../messages/en.json";
import tr from "../../../messages/tr.json";

const read = (relativePath: string) =>
  readFileSync(resolve(process.cwd(), relativePath), "utf8");

const marketingHeader = read("src/components/layout/marketing-header.tsx");
const marketingFooter = read("src/components/layout/marketing-footer.tsx");
const marketingLayout = read("src/app/[locale]/(marketing)/layout.tsx");
const appShell = read("src/components/layout/app-shell.tsx");
const adminShell = read("src/components/layout/admin-shell.tsx");
const adminLayout = read("src/app/[locale]/(admin)/layout.tsx");
const rootLayout = read("src/app/[locale]/layout.tsx");
const tokensPage = read("src/app/[locale]/tokens/page.tsx");

describe("marketing shell", () => {
  test("provides a localized skip link and focusable main target", () => {
    expect(marketingHeader).toContain('href="#main-content"');
    expect(marketingLayout).toContain('id="main-content"');
    expect(marketingLayout).toContain("tabIndex={-1}");
    expect(en.MarketingShell.skipToContent).toBe("Skip to content");
    expect(tr.MarketingShell.skipToContent).toBe("İçeriğe geç");
  });

  test("collapses navigation behind an accessible toggle below md", () => {
    expect(marketingHeader).toContain('data-marketing-menu-button="true"');
    expect(marketingHeader).toContain("aria-expanded={menuOpen}");
    expect(marketingHeader).toContain('aria-controls="marketing-mobile-menu"');
    expect(marketingHeader).toContain("md:hidden");
    expect(marketingHeader).toContain('data-marketing-nav="desktop"');
    expect(marketingHeader).toContain('data-marketing-nav="mobile"');
    expect(marketingHeader).toContain("touch-target");
  });

  test("renders header, content and footer in the marketing layout", () => {
    expect(marketingLayout).toContain("<MarketingHeader />");
    expect(marketingLayout).toContain("<MarketingFooter />");
    expect(marketingFooter).toContain("footer.rights");
  });
});

describe("app shell", () => {
  test("provides a localized skip link and focusable main target", () => {
    expect(appShell).toContain('href="#main-content"');
    expect(appShell).toContain('id="main-content"');
    expect(appShell).toContain("tabIndex={-1}");
    expect(en.AppShell.skipToContent).toBe("Skip to content");
    expect(tr.AppShell.skipToContent).toBe("İçeriğe geç");
  });

  test("renders one bottom OS dock: a square bar first, floating when it fits", () => {
    expect(appShell).toContain('data-app-nav="bottom"');
    expect(appShell).toContain('data-os-dock="true"');
    expect(appShell).toContain("pos-os-dock");
    expect(appShell).toContain("pb-safe");
    expect(appShell).toContain("touch-target");
    expect(appShell).toContain("bg-primary text-primary-foreground");
    // Geometry is covered in tests/e2e/os-dock.spec.ts.
    expect(appShell).toContain("w-full overflow-x-auto border-t");
    expect(appShell).toContain("sm:rounded-3xl");
    expect(appShell).not.toContain("md:hidden");
  });

  test("removes the left global sidebar across all viewports", () => {
    expect(appShell).not.toContain('data-app-nav="side"');
    expect(appShell).not.toContain("<aside");
  });

  test("treats the app shell as operating-system chrome", () => {
    expect(appShell).not.toContain('data-app-chrome="true"');
    expect(appShell).not.toContain("<LocaleSwitcher />");
    expect(appShell).not.toContain("<ThemeSwitcher />");
    expect(appShell).toContain("pos-os-wallpaper");
    expect(appShell).toContain('aria-current={active ? "page" : undefined}');
    expect(appShell).toContain("LOCAL_SETTINGS_EVENT");
    expect(en.AppShell.workspaceMode).not.toBe(tr.AppShell.workspaceMode);
    expect(en.AppShell.workspaceHint).not.toBe(tr.AppShell.workspaceHint);
  });

  test("keeps the OS viewport fixed and delegates scrolling to the workspace", () => {
    expect(appShell).toContain("h-dvh flex-col overflow-hidden");
    expect(appShell).toContain(
      "min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto",
    );
  });

  test("provides a sticky safe-area action bar for page actions", () => {
    expect(appShell).toContain('data-sticky-action-bar="true"');
    expect(appShell).toContain("sticky bottom-0");
    expect(appShell).toContain("pb-safe");
  });
});

describe("admin shell", () => {
  test("provides a localized skip link and focusable main target", () => {
    expect(adminShell).toContain('href="#main-content"');
    expect(adminShell).toContain('id="main-content"');
    expect(adminShell).toContain("tabIndex={-1}");
    expect(en.AdminShell.skipToContent).toBe("Skip to content");
    expect(tr.AdminShell.skipToContent).toBe("İçeriğe geç");
  });

  test("keeps the panel usable on phones with a scrollable chip nav", () => {
    expect(adminShell).toContain('data-admin-nav="side"');
    expect(adminShell).toContain('data-admin-nav="top"');
    expect(adminShell).toContain("overflow-x-auto");
    expect(adminShell).toContain("md:hidden");
  });

  test("gives the admin header the dashboard-style workspace hierarchy", () => {
    expect(adminShell).toContain("workspaceLabel");
    expect(adminShell).toContain("secureWorkspace");
    expect(adminShell).toContain("font-heading text-xl font-semibold");
    expect(adminShell).toContain("bg-primary/12");
    expect(en.AdminShell.workspaceLabel).not.toBe(tr.AdminShell.workspaceLabel);
    expect(en.AdminShell.secureWorkspace).not.toBe(
      tr.AdminShell.secureWorkspace,
    );
  });

  test("marks the whole admin segment noindex", () => {
    expect(adminLayout).toContain("index: false");
    expect(adminLayout).toContain("follow: false");
  });
});

describe("shell ownership and stub routes", () => {
  test("leaves the language switcher to the shells, not the root layout", () => {
    expect(rootLayout).not.toContain("LocaleSwitcher");
    expect(appShell).not.toContain("<LocaleSwitcher />");
    expect(adminShell).toContain("<LocaleSwitcher />");
    expect(marketingHeader).toContain("<LocaleSwitcher />");
    // The standalone tokens page belongs to no shell, so it hosts its own.
    expect(tokensPage).toContain("<LocaleSwitcher />");
  });

  test("keeps every shell navigation target routable", () => {
    const stubPages = [
      "src/app/[locale]/(marketing)/features/page.tsx",
      "src/app/[locale]/(marketing)/pricing/page.tsx",
      "src/app/[locale]/(marketing)/contact/page.tsx",
      "src/app/[locale]/(marketing)/forgot-password/page.tsx",
      "src/app/[locale]/(marketing)/reset-password/page.tsx",
      "src/app/[locale]/(app)/dashboard/page.tsx",
      "src/app/[locale]/(app)/tables/page.tsx",
      "src/app/[locale]/(app)/bills/page.tsx",
      "src/app/[locale]/(app)/menu/page.tsx",
      "src/app/[locale]/(app)/analytics/page.tsx",
      "src/app/[locale]/(app)/staff/page.tsx",
      "src/app/[locale]/(app)/profile/page.tsx",
      "src/app/[locale]/(app)/subscription/page.tsx",
      "src/app/[locale]/(admin)/admin/page.tsx",
      "src/app/[locale]/(admin)/admin/businesses/page.tsx",
      "src/app/[locale]/(admin)/admin/subscriptions/page.tsx",
      "src/app/[locale]/(admin)/admin/users/page.tsx",
    ];
    for (const page of stubPages) {
      expect(existsSync(resolve(process.cwd(), page)), page).toBe(true);
    }
  });

  test("keeps the analytics canonical route and no longer redirects /reports", () => {
    const analyticsPage = readFileSync(
      resolve(process.cwd(), "src/app/[locale]/(app)/analytics/page.tsx"),
      "utf8",
    );
    const nextConfig = readFileSync(
      resolve(process.cwd(), "next.config.ts"),
      "utf8",
    );
    expect(analyticsPage).toContain("ReportsPageContent");
    expect(analyticsPage).toContain("generateMetadata");
    // PLAN 16.5 reclaimed /reports for the Reports history screen, so the
    // 16.4 /reports -> /analytics redirect must stay removed.
    expect(nextConfig).not.toContain('destination: "/:locale/analytics"');
    expect(nextConfig).not.toContain('source: "/:locale/reports"');
  });

  test("keeps the dock on /analytics and lists Reports history separately in the launcher", () => {
    const appShell = readFileSync(
      resolve(process.cwd(), "src/components/layout/app-shell.tsx"),
      "utf8",
    );
    const launcher = readFileSync(
      resolve(
        process.cwd(),
        "src/features/dashboard/components/pos-os-home.tsx",
      ),
      "utf8",
    );
    expect(appShell).toContain('href: "/analytics"');
    expect(appShell).not.toContain('href: "/reports"');
    // The launcher offers both the Reports history screen (PLAN 16.5) and
    // the Analytics canonical route.
    expect(launcher).toContain('href: "/reports"');
    expect(launcher).toContain('href: "/analytics"');
  });

  test("keeps shell message keys in parity between en and tr", () => {
    const namespaces = [
      "MarketingShell",
      "AppShell",
      "AdminShell",
      "Placeholder",
    ] as const;
    for (const namespace of namespaces) {
      expect(Object.keys(en[namespace]).sort()).toEqual(
        Object.keys(tr[namespace]).sort(),
      );
    }
    expect(Object.keys(en.AppShell.nav).sort()).toEqual(
      Object.keys(tr.AppShell.nav).sort(),
    );
    expect(en.AppShell.nav.dashboard).toBe("Dashboard");
    expect(tr.AppShell.nav.dashboard).toBe("Panel");
    expect(tr.MarketingShell.nav.pricing.length).toBeGreaterThan(
      en.MarketingShell.nav.pricing.length,
    );
    expect(en.AppShell.nav.workspace).toBe("Workspaces");
    expect(tr.AppShell.nav.workspace).toBe("Çalışma alanları");
  });
});
