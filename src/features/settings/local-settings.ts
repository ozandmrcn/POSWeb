/*
 * Device-local launcher preferences (Web PLAN 12.5). These values only
 * control presentation in the current browser. They never grant access,
 * select a tenant, change a role or alter receipt/business behavior.
 */
export type OptionalLauncherApp =
  | "stock"
  | "qrMenus"
  | "discounts"
  | "barcodeEnabled"
  | "requestSound"
  | "fiscalDocuments";
export type LauncherApp =
  | "tables"
  | "bills"
  | "menu"
  | "reports"
  | "staff"
  | "staffWorkspace"
  | "stock"
  | "qrMenus"
  | "requests"
  | "profile"
  | "subscription"
  | "settings";
export type QuickAccessApp = LauncherApp;
export type NavbarApp = LauncherApp;

export interface LocalLauncherSettings {
  stock: boolean;
  qrMenus: boolean;
  discounts: boolean;
  receiptActions: boolean;
  barcodeEnabled: boolean;
  requestSound: boolean;
  fiscalDocuments: boolean;
  quickAccessApps: QuickAccessApp[];
  navbarApps: NavbarApp[];
}

export const LOCAL_SETTINGS_COOKIE = "pos_launcher_apps";
export const LOCAL_SETTINGS_EVENT = "pos:local-settings-changed";
export const LOCAL_SETTINGS_MAX_AGE = 60 * 60 * 24 * 365;

export const DEFAULT_LOCAL_LAUNCHER_SETTINGS: LocalLauncherSettings = {
  stock: true,
  qrMenus: true,
  discounts: true,
  receiptActions: true,
  barcodeEnabled: true,
  requestSound: true,
  fiscalDocuments: false,
  quickAccessApps: [
    "tables",
    "bills",
    "menu",
    "reports",
    "staff",
    "staffWorkspace",
    "requests",
    "stock",
    "qrMenus",
    "subscription",
    "settings",
  ],
  navbarApps: [
    "tables",
    "bills",
    "menu",
    "reports",
    "requests",
    "profile",
    "settings",
  ],
};

/** Settings is a permanent OS destination and always occupies the final slot. */
export function normalizeLocalLauncherSettings(
  settings: LocalLauncherSettings,
): LocalLauncherSettings {
  const pinSettingsLast = <T extends LauncherApp>(apps: T[]): T[] => [
    ...apps.filter((app) => app !== "settings"),
    "settings" as T,
  ];

  return {
    ...settings,
    quickAccessApps: pinSettingsLast(settings.quickAccessApps),
    navbarApps: pinSettingsLast(
      settings.navbarApps.includes("requests")
        ? settings.navbarApps
        : [...settings.navbarApps, "requests"],
    ),
  };
}

export function parseLocalLauncherSettings(
  value: string | undefined,
): LocalLauncherSettings {
  const settings = { ...DEFAULT_LOCAL_LAUNCHER_SETTINGS };
  if (!value) return settings;

  for (const entry of value.split(",")) {
    const [key, state] = entry.split("=");
    if (key === "quickAccess") {
      settings.quickAccessApps = (state ?? "")
        .split("|")
        .filter(isQuickAccessApp) as QuickAccessApp[];
      continue;
    }
    if (key === "navbar") {
      const parsed = (state ?? "")
        .split("|")
        .filter(isLauncherApp) as NavbarApp[];
      settings.navbarApps = parsed.includes("requests")
        ? parsed
        : [...parsed, "requests"];
      continue;
    }
    if (
      key === "stock" ||
      key === "qrMenus" ||
      key === "discounts" ||
      key === "receiptActions" ||
      key === "barcodeEnabled" ||
      key === "requestSound" ||
      key === "fiscalDocuments"
    ) {
      settings[key] = state !== "0";
    }
  }
  return normalizeLocalLauncherSettings(settings);
}

export function localLauncherCookieValue(
  settings: LocalLauncherSettings,
): string {
  const normalized = normalizeLocalLauncherSettings(settings);
  return `stock=${normalized.stock ? "1" : "0"},qrMenus=${normalized.qrMenus ? "1" : "0"},discounts=${normalized.discounts ? "1" : "0"},receiptActions=${normalized.receiptActions ? "1" : "0"},barcodeEnabled=${normalized.barcodeEnabled ? "1" : "0"},requestSound=${normalized.requestSound ? "1" : "0"},fiscalDocuments=${normalized.fiscalDocuments ? "1" : "0"},quickAccess=${normalized.quickAccessApps.join("|")},navbar=${normalized.navbarApps.join("|")}`;
}

function isLauncherApp(value: string): value is LauncherApp {
  return [
    "tables",
    "bills",
    "menu",
    "reports",
    "staff",
    "staffWorkspace",
    "stock",
    "qrMenus",
    "requests",
    "profile",
    "subscription",
    "settings",
  ].includes(value as QuickAccessApp);
}

function isQuickAccessApp(value: string): value is QuickAccessApp {
  return isLauncherApp(value);
}

export function localLauncherCookieString(
  settings: LocalLauncherSettings,
): string {
  return `${LOCAL_SETTINGS_COOKIE}=${localLauncherCookieValue(settings)}; Path=/; Max-Age=${LOCAL_SETTINGS_MAX_AGE}; SameSite=Lax`;
}

export function saveLocalLauncherSettings(
  settings: LocalLauncherSettings,
): void {
  const normalized = normalizeLocalLauncherSettings(settings);
  document.cookie = localLauncherCookieString(normalized);
  window.dispatchEvent(
    new CustomEvent<LocalLauncherSettings>(LOCAL_SETTINGS_EVENT, {
      detail: normalized,
    }),
  );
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
