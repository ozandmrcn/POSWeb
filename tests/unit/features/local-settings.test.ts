import { describe, expect, it } from "vitest";
import {
  DEFAULT_LOCAL_LAUNCHER_SETTINGS,
  localLauncherCookieString,
  parseLocalLauncherSettings,
} from "@/features/settings/local-settings";

describe("local launcher settings", () => {
  it("defaults optional applications to visible", () => {
    expect(parseLocalLauncherSettings(undefined)).toEqual(
      DEFAULT_LOCAL_LAUNCHER_SETTINGS,
    );
    expect(DEFAULT_LOCAL_LAUNCHER_SETTINGS.quickAccessApps).toContain(
      "settings",
    );
    expect(DEFAULT_LOCAL_LAUNCHER_SETTINGS.navbarApps).toContain("tables");
    expect(DEFAULT_LOCAL_LAUNCHER_SETTINGS.quickAccessApps.at(-1)).toBe(
      "settings",
    );
    expect(DEFAULT_LOCAL_LAUNCHER_SETTINGS.navbarApps.at(-1)).toBe("settings");
  });

  it("restores pinned settings and requests in legacy cookies", () => {
    const parsed = parseLocalLauncherSettings(
      "quickAccess=tables|settings|requests,navbar=tables|settings",
    );

    expect(parsed.quickAccessApps.at(-1)).toBe("settings");
    expect(parsed.navbarApps).toEqual(["tables", "requests", "settings"]);
  });

  it("parses and serializes only device-local optional app choices", () => {
    expect(
      parseLocalLauncherSettings(
        "stock=0,qrMenus=1,discounts=0,receiptActions=0,quickAccess=",
      ),
    ).toEqual({
      stock: false,
      qrMenus: true,
      discounts: false,
      receiptActions: false,
      barcodeEnabled: true,
      requestSound: true,
      fiscalDocuments: false,
      quickAccessApps: ["settings"],
      navbarApps: DEFAULT_LOCAL_LAUNCHER_SETTINGS.navbarApps,
    });
    expect(
      localLauncherCookieString({
        stock: false,
        qrMenus: true,
        discounts: false,
        receiptActions: false,
        barcodeEnabled: false,
        requestSound: false,
        fiscalDocuments: false,
        quickAccessApps: ["settings"],
        navbarApps: ["settings"],
      }),
    ).toContain(
      "pos_launcher_apps=stock=0,qrMenus=1,discounts=0,receiptActions=0,barcodeEnabled=0,requestSound=0,fiscalDocuments=0,quickAccess=settings",
    );
    expect(
      localLauncherCookieString({
        stock: false,
        qrMenus: true,
        discounts: false,
        receiptActions: false,
        barcodeEnabled: false,
        requestSound: false,
        fiscalDocuments: false,
        quickAccessApps: ["settings"],
        navbarApps: ["settings"],
      }),
    ).toContain("navbar=requests|settings");
    expect(
      localLauncherCookieString({
        stock: false,
        qrMenus: true,
        discounts: false,
        receiptActions: false,
        barcodeEnabled: false,
        requestSound: false,
        fiscalDocuments: false,
        quickAccessApps: ["settings"],
        navbarApps: ["settings"],
      }),
    ).toContain("SameSite=Lax");
  });
});
