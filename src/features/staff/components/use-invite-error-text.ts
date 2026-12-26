/*
 * Staff invite errors as display text. Maps backend codes once per feature so
 * raw backend messages never reach the UI.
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
    if (error instanceof ApiError) {
      if (error.code === "INVALID_INVITE") {
        return t("inviteUnusable");
      }
      if (error.code === "PHONE_REQUIRED") {
        return t("phoneRequired");
      }
      if (error.code === "INVALID_PHONE") {
        return t("phoneInvalid");
      }
      if (error.code === "ALREADY_MEMBER") {
        return t("alreadyMember");
      }
      if (error.code === "MEMBERSHIP_INACTIVE") {
        return t("membershipInactive");
      }
    }
    const mapped = mapAuthError(error, "register");
    return mapped.key === "network" || mapped.key === "rateLimited"
      ? authErrorText(mapped)
      : t("generic");
  };
}
