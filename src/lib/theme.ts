/*
 * Theme helpers for plan 1.7 (decision D9). Cookie name and values are shared
 * by the server layout and the client ThemeSwitcher so both stay in sync.
 */
export type Theme = "dark" | "light" | "system";

export const THEME_COOKIE = "theme";
export const THEME_MAX_AGE = 60 * 60 * 24 * 365;

export function parseTheme(value: string | undefined): Theme {
  if (value === "dark" || value === "light" || value === "system") {
    return value;
  }
  return "dark";
}

export function themeCookieString(value: Theme): string {
  return `${THEME_COOKIE}=${value}; Path=/; Max-Age=${THEME_MAX_AGE}; SameSite=Lax`;
}
