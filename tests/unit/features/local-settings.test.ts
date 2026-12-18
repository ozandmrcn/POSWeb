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
  });

  it("parses and serializes only device-local optional app choices", () => {
    expect(parseLocalLauncherSettings("stock=0,qrMenus=1")).toEqual({
      stock: false,
      qrMenus: true,
    });
    expect(
      localLauncherCookieString({ stock: false, qrMenus: true }),
    ).toContain("pos_launcher_apps=stock=0,qrMenus=1");
    expect(
      localLauncherCookieString({ stock: false, qrMenus: true }),
    ).toContain("SameSite=Lax");
  });
});
