/* An account made with Google has no password; offer to set one. */
"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useSessionState } from "@/lib/session/use-session-state";
import { useMe } from "../hooks/use-me";

export function GooglePasswordHint() {
  const t = useTranslations("Auth.google");
  const signedIn = useSessionState().status === "signed-in";
  const me = useMe({ enabled: signedIn });
  if (me.data?.hasPassword !== false) return null;
  return (
    <p className="text-base">
      {t("noPassword")}{" "}
      <Link
        href="/forgot-password"
        className="inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4"
      >
        {t("addPassword")}
      </Link>
    </p>
  );
}
