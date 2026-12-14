/*
 * Translates the hosting platform's country hint into the last-resort locale
 * for next-intl. Prefix, cookie and Accept-Language are handled by next-intl
 * itself and take precedence over this value, matching decision D4.
 */
import type { AppLocale } from "./routing";

export const COUNTRY_HEADER = "x-vercel-ip-country";

export function defaultLocaleForCountry(
  country: string | null | undefined,
): AppLocale {
  return country?.trim().toUpperCase() === "TR" ? "tr" : "en";
}

export function defaultLocaleForRequest(headers: Headers): AppLocale {
  return defaultLocaleForCountry(headers.get(COUNTRY_HEADER));
}
