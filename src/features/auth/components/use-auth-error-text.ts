/*
 * Translates a mapped auth error into display text (Web PLAN 3.3).
 *
 * `mapAuthError` (features/auth/auth-errors) returns message KEYS plus an
 * optional Retry-After; this hook is the single place those keys become
 * localized sentences, choosing the seconds variant of the 429 message
 * only when the server actually sent a wait time. Raw backend messages
 * never pass through here by construction.
 */
"use client";

import { useTranslations } from "next-intl";
import type { MappedAuthError } from "../auth-errors";

export function useAuthErrorText() {
  const t = useTranslations("Auth.errors");

  return (mapped: MappedAuthError): string => {
    if (mapped.key === "rateLimited") {
      return mapped.seconds
        ? t("rateLimitedWithSeconds", { seconds: mapped.seconds })
        : t("rateLimited");
    }
    return t(mapped.key);
  };
}
