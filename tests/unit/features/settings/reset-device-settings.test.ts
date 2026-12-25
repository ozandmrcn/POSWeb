// @vitest-environment jsdom
/* "Reset all settings" brings back the default dock and the dark theme. */
import { describe, expect, it } from "vitest";
import {
  DEFAULT_LOCAL_LAUNCHER_SETTINGS,
  readLocalLauncherSettings,
  saveLocalLauncherSettings,
} from "@/features/settings/local-settings";
import { resetDeviceSettings } from "@/features/settings/reset-device-settings";

describe("resetDeviceSettings", () => {
  it("forgets this device's choices", () => {
    saveLocalLauncherSettings({
      ...DEFAULT_LOCAL_LAUNCHER_SETTINGS,
      requestSound: false,
      navbarApps: ["menu", "settings"],
    });
    document.cookie = "theme=light; Path=/";

    resetDeviceSettings();

    expect(readLocalLauncherSettings()).toEqual(
      DEFAULT_LOCAL_LAUNCHER_SETTINGS,
    );
    expect(document.cookie).toContain("theme=dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });
});
