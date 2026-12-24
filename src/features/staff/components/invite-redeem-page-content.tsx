/*
 * Invite page body. With a pending invite (from the link, the QR code or a typed
 * code) it shows the welcome; otherwise it asks for a code. Both work signed in
 * and signed out; only the restore attempt shows the loader.
 */
"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { useSessionState } from "@/lib/session/use-session-state";
import { clearPendingInvite, usePendingInvite } from "../pending-invite";
import { InviteCodeEntry } from "./invite-code-entry";
import { InviteWelcome } from "./invite-welcome";

export function InviteRedeemPageContent() {
  const t = useTranslations("InviteRedeem");
  const state = useSessionState();
  const code = usePendingInvite();
  // Covers the moment between forgetting the invite and leaving the page, so the
  // empty code form does not flash. Next.js keeps the state of a page the user
  // left, hence the reset when it is hidden.
  const [leaving, setLeaving] = useState(false);
  useEffect(() => () => setLeaving(false), []);

  if (state.status === "restoring" || leaving) {
    return <PosOsLoader label={t("loading")} inline />;
  }

  if (!code) return <InviteCodeEntry />;

  return (
    <InviteWelcome
      // A second scanned invite starts again from the choice.
      key={code}
      code={code}
      onChangeCode={() => clearPendingInvite()}
      onFinished={() => {
        setLeaving(true);
        clearPendingInvite();
      }}
    />
  );
}
