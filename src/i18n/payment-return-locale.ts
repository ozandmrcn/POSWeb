/*
 * Keeps the selected locale across the backend's global payment callback.
 * Only valid callback statuses can trigger this rewrite; arbitrary query
 * values never affect routing or access.
 */
import type { AppLocale } from "./routing";

export function paymentReturnLocale(options: {
  pathLocale: string;
  cookieLocale: string | undefined;
  status: string | null;
}): AppLocale | null {
  const validStatus =
    options.status === "success" || options.status === "failed";
  const validCookie =
    options.cookieLocale === "en" || options.cookieLocale === "tr";

  if (
    !validStatus ||
    !validCookie ||
    options.cookieLocale === options.pathLocale
  ) {
    return null;
  }
  return options.cookieLocale === "en" ? "en" : "tr";
}
