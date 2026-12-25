import { describe, expect, it } from "vitest";
import {
  DEFAULT_LOCAL_LAUNCHER_SETTINGS,
  localLauncherCookieString,
  parseLocalLauncherSettings,
  type LauncherApp,
} from "@/features/settings/local-settings";

describe("local launcher settings", () => {
  it("defaults optional applications and navbar destinations", () => {
    expect(parseLocalLauncherSettings(undefined)).toEqual(
      DEFAULT_LOCAL_LAUNCHER_SETTINGS,
    );
    expect(DEFAULT_LOCAL_LAUNCHER_SETTINGS.navbarApps).toContain("tables");
    expect(DEFAULT_LOCAL_LAUNCHER_SETTINGS.navbarApps.at(-1)).toBe("settings");
  });

  it("ignores the removed quick-access cookie and normalizes the navbar", () => {
    const parsed = parseLocalLauncherSettings(
      "quickAccess=tables|settings|requests,navbar=tables|settings",
    );

    expect(parsed).not.toHaveProperty("quickAccessApps");
    expect(parsed.navbarApps).toEqual(["tables", "requests", "settings"]);
  });

  it("keeps fiscal documents off even when an older cookie had them on", () => {
    expect(
      parseLocalLauncherSettings("fiscalDocuments=1,stock=0"),
    ).toMatchObject({ fiscalDocuments: false, stock: false });
  });

  it("parses and serializes only device-local optional app choices", () => {
    const settings = {
      stock: false,
      qrMenus: true,
      discounts: false,
      receiptActions: false,
      barcodeEnabled: false,
      requestSound: false,
      fiscalDocuments: false,
      fullscreenEnabled: false,
      navbarApps: ["settings"] as LauncherApp[],
    };

    expect(
      parseLocalLauncherSettings(
        "stock=0,qrMenus=1,discounts=0,receiptActions=0",
      ),
    ).toMatchObject({
      stock: false,
      qrMenus: true,
      discounts: false,
      receiptActions: false,
      fullscreenEnabled: false,
    });
    expect(localLauncherCookieString(settings)).toContain(
      "pos_launcher_apps=stock=0,qrMenus=1,discounts=0,receiptActions=0,barcodeEnabled=0,requestSound=0,fiscalDocuments=0,fullscreenEnabled=0,navbar=requests|settings",
    );
    expect(localLauncherCookieString(settings)).toContain("SameSite=Lax");
  });

  it("starts with the service screens, few enough for a 320 px phone", () => {
    expect(DEFAULT_LOCAL_LAUNCHER_SETTINGS.navbarApps).toEqual([
      "tables",
      "orders",
      "requests",
      "menu",
      "reports",
      "settings",
    ]);
  });
});
