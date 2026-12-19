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
  navbarApps: ["tables", "bills", "menu", "reports", "requests", "profile"],
};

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
  return settings;
}

export function localLauncherCookieValue(
  settings: LocalLauncherSettings,
): string {
  return `stock=${settings.stock ? "1" : "0"},qrMenus=${settings.qrMenus ? "1" : "0"},discounts=${settings.discounts ? "1" : "0"},receiptActions=${settings.receiptActions ? "1" : "0"},barcodeEnabled=${settings.barcodeEnabled ? "1" : "0"},requestSound=${settings.requestSound ? "1" : "0"},fiscalDocuments=${settings.fiscalDocuments ? "1" : "0"},quickAccess=${settings.quickAccessApps.join("|")},navbar=${settings.navbarApps.join("|")}`;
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
  document.cookie = localLauncherCookieString(settings);
  window.dispatchEvent(
    new CustomEvent<LocalLauncherSettings>(LOCAL_SETTINGS_EVENT, {
      detail: settings,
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
