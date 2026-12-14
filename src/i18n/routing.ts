/*
 * Central locale routing config shared by the proxy, navigation helpers and
 * request configuration. Prefixes are always visible so `/en` and `/tr` are
 * stable URLs, and the locale cookie remembers an explicit switch for a year.
 */
import { defineRouting } from "next-intl/routing";

export const locales = ["en", "tr"] as const;
export type AppLocale = (typeof locales)[number];

export const routing = defineRouting({
  locales: [...locales],
  defaultLocale: "en",
  localePrefix: "always",
  localeDetection: true,
  localeCookie: {
    name: "NEXT_LOCALE",
    maxAge: 60 * 60 * 24 * 365,
  },
  alternateLinks: true,
});
