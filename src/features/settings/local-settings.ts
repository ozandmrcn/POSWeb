/*
 * Device-local launcher preferences (Web PLAN 12.5). These values only
 * control presentation in the current browser. They never grant access,
 * select a tenant, change a role or alter receipt/business behavior.
 */
export type OptionalLauncherApp = "stock" | "qrMenus";

export interface LocalLauncherSettings {
  stock: boolean;
  qrMenus: boolean;
  receiptActions: boolean;
}

export const LOCAL_SETTINGS_COOKIE = "pos_launcher_apps";
export const LOCAL_SETTINGS_MAX_AGE = 60 * 60 * 24 * 365;

export const DEFAULT_LOCAL_LAUNCHER_SETTINGS: LocalLauncherSettings = {
  stock: true,
  qrMenus: true,
  receiptActions: true,
};

export function parseLocalLauncherSettings(
  value: string | undefined,
): LocalLauncherSettings {
  const settings = { ...DEFAULT_LOCAL_LAUNCHER_SETTINGS };
  if (!value) return settings;

  for (const entry of value.split(",")) {
    const [key, state] = entry.split("=");
    if (key === "stock" || key === "qrMenus" || key === "receiptActions") {
      settings[key] = state !== "0";
    }
  }
  return settings;
}

export function localLauncherCookieValue(
  settings: LocalLauncherSettings,
): string {
  return `stock=${settings.stock ? "1" : "0"},qrMenus=${settings.qrMenus ? "1" : "0"},receiptActions=${settings.receiptActions ? "1" : "0"}`;
}

export function localLauncherCookieString(
  settings: LocalLauncherSettings,
): string {
  return `${LOCAL_SETTINGS_COOKIE}=${localLauncherCookieValue(settings)}; Path=/; Max-Age=${LOCAL_SETTINGS_MAX_AGE}; SameSite=Lax`;
}

export function readLocalLauncherSettings(): LocalLauncherSettings {
  if (typeof document === "undefined") {
    return { ...DEFAULT_LOCAL_LAUNCHER_SETTINGS };
  }
  const value = document.cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${LOCAL_SETTINGS_COOKIE}=`))
    ?.slice(LOCAL_SETTINGS_COOKIE.length + 1);
  return parseLocalLauncherSettings(value);
}
