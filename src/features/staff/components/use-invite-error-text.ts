/*
 * Redeem errors as display text. The backend answers one generic INVALID_INVITE
 * for a wrong, used or expired code, a wrong password and an existing
 * membership, so that accounts cannot be probed; the text lists those reasons
 * instead of guessing one.
 */
"use client";

import { useTranslations } from "next-intl";
import { mapAuthError } from "@/features/auth/auth-errors";
import { useAuthErrorText } from "@/features/auth/components/use-auth-error-text";
import { ApiError } from "@/lib/api/client";

export function useInviteErrorText() {
  const t = useTranslations("InviteRedeem");
  const authErrorText = useAuthErrorText();

  return (error: unknown): string => {
    if (error instanceof ApiError && error.code === "INVALID_INVITE") {
      return t("inviteUnusable");
    }
    const mapped = mapAuthError(error, "register");
    return mapped.key === "network" || mapped.key === "rateLimited"
      ? authErrorText(mapped)
      : t("generic");
  };
}
