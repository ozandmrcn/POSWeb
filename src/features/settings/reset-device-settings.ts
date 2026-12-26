/*
 * Puts this device's preferences back to how a new browser starts: the dock,
 * the optional apps, sound, full screen and the theme. Nothing on the server
 * changes, and the language stays, because it is part of the address.
 */
import { parseTheme, themeCookieString, applyThemeColor } from "@/lib/theme";
import {
  DEFAULT_LOCAL_LAUNCHER_SETTINGS,
  saveLocalLauncherSettings,
  type LocalLauncherSettings,
} from "./local-settings";

export function resetDeviceSettings(): LocalLauncherSettings {
  const settings = {
    ...DEFAULT_LOCAL_LAUNCHER_SETTINGS,
    navbarApps: [...DEFAULT_LOCAL_LAUNCHER_SETTINGS.navbarApps],
  };
  saveLocalLauncherSettings(settings);

  const theme = parseTheme(undefined);
  const isDark = theme === "dark";
  document.cookie = themeCookieString(theme);
  document.documentElement.classList.toggle("dark", isDark);
  document.documentElement.style.colorScheme = theme;
  applyThemeColor(isDark);

  if (document.fullscreenElement) void document.exitFullscreen?.();
  return settings;
}
