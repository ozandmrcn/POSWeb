/*
 * Answer to one invite. It stays on screen until the person joins or declines.
 *
 * `POST /v1/staff-invites/redeem` is the only join endpoint. It takes no session:
 * it creates an account for a new email and checks the password for a known one.
 * That gives three paths:
 * - new here: redeem creates the account, then we sign in;
 * - has an account: sign in FIRST, then redeem. Redeeming directly would turn a
 *   mistyped email into a new account;
 * - already signed in: confirm with the password, then redeem.
 *
 * The backend has no endpoint that describes an invite, so the business and role are
 * not shown before joining (see the staff invite note in PLAN.md).
 */
"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { useMe } from "@/features/auth/hooks/use-me";
import { useRouter } from "@/i18n/navigation";
import { useSessionState } from "@/lib/session/use-session-state";
import { InviteAccountForm } from "./invite-account-form";
import { InviteRedeemForm } from "./invite-redeem-form";

export function InviteWelcome({
  code,
  onFinished,
}: {
  code: string;
  /** The invite was used or declined; forget it. This component navigates. */
  onFinished: () => void;
}) {
  const t = useTranslations("InviteRedeem");
  const tCommon = useTranslations("Auth.common");
  const router = useRouter();
  const queryClient = useQueryClient();
  const signedIn = useSessionState().status === "signed-in";
  const me = useMe({ enabled: signedIn });
  // The chosen path stays mounted while it signs the person in; otherwise the
  // session change would replace the form in the middle of its own submit.
  const [path, setPath] = useState<"login" | "register" | null>(null);

  const decline = () => {
    onFinished();
    router.push(signedIn ? "/signed-in" : "/");
  };

  const joined = () => {
    onFinished();
    // The membership list changed; the workspace chooser must read it again.
    void queryClient.invalidateQueries({ queryKey: ["business"] });
    router.push("/signed-in");
  };

  let step;
  if (path === "register") {
    step = <InviteRedeemForm code={code} onJoined={onFinished} />;
  } else if (path === "login") {
    step = <InviteAccountForm code={code} onJoined={joined} />;
  } else if (signedIn) {
    if (me.isError) {
      step = (
        <div className="flex flex-col gap-3">
          <Banner variant="error" title={t("accountUnavailable")} />
          <Button size="lg" onClick={() => void me.refetch()}>
            {t("retry")}
          </Button>
        </div>
      );
    } else if (!me.data) {
      step = <PosOsLoader label={tCommon("loading")} inline />;
    } else {
      step = (
        <InviteAccountForm
          code={code}
          signedInEmail={me.data.userEmail}
          onJoined={joined}
        />
      );
    }
  } else {
    step = (
      <div className="flex flex-col gap-3">
        <Button size="lg" onClick={() => setPath("register")}>
          {t("chooseRegister")}
        </Button>
        <Button size="lg" variant="outline" onClick={() => setPath("login")}>
          {t("chooseLogin")}
        </Button>
      </div>
    );
  }

  return (
    <div data-invite-welcome="true" className="flex min-w-0 flex-col gap-5">
      <Banner
        variant="info"
        title={t("welcomeTitle")}
        description={t("welcomeBody")}
      />
      {step}
      <div className="flex flex-col gap-2 border-t pt-4">
        {path && (
          <Button
            size="lg"
            variant="ghost"
            onClick={() => setPath(path === "login" ? "register" : "login")}
          >
            {path === "login" ? t("switchToRegister") : t("switchToLogin")}
          </Button>
        )}
        <Button size="lg" variant="ghost" onClick={decline}>
          {t("decline")}
        </Button>
      </div>
    </div>
  );
}
