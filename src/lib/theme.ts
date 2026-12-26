/*
 * Theme helpers for plan 1.7 (decision D9). Cookie name and values are shared
 * by the server layout and the client ThemeSwitcher so both stay in sync.
 */
export type Theme = "dark" | "light" | "system";

export const THEME_COOKIE = "theme";
export const THEME_MAX_AGE = 60 * 60 * 24 * 365;

/*
 * Color of the phone's status and navigation bars in the installed app. It is
 * the dock's color (`--card` in globals.css), so the bars and the dock read as
 * one surface.
 */
export const THEME_BAR_COLORS = { dark: "#2a2320", light: "#ffffff" } as const;

export function applyThemeColor(isDark: boolean): void {
  let meta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"]',
  );
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "theme-color";
    document.head.appendChild(meta);
  }
  meta.content = THEME_BAR_COLORS[isDark ? "dark" : "light"];
}

export function parseTheme(value: string | undefined): Theme {
  if (value === "dark" || value === "light" || value === "system") {
    return value;
  }
  return "dark";
}

export function themeCookieString(value: Theme): string {
  return `${THEME_COOKIE}=${value}; Path=/; Max-Age=${THEME_MAX_AGE}; SameSite=Lax`;
}
