/*
 * Keeps the selected locale across the backend's global payment callback.
 * Only valid callback statuses can trigger this rewrite; arbitrary query
 * values never affect routing or access.
 */
import type { AppLocale } from "./routing";

export function paymentReturnLocale(options: {
  pathLocale: string;
  cookieLocale: string | undefined;
  paymentCookieLocale?: string | undefined;
  status: string | null;
}): AppLocale | null {
  const validStatus =
    options.status === "success" || options.status === "failed";
  const preferredLocale = options.paymentCookieLocale ?? options.cookieLocale;
  const validCookie = preferredLocale === "en" || preferredLocale === "tr";

  if (!validStatus || !validCookie || preferredLocale === options.pathLocale) {
    return null;
  }
  return preferredLocale === "en" ? "en" : "tr";
}
