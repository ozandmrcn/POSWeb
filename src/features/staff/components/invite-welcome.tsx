/*
 * Answer to one invite. It stays on screen until the person joins or declines.
 *
 * On mount, `POST /v1/staff-invites/preview` checks the code and returns the
 * business name, invited role, and expiry date. The code is sent in the POST
 * body and never appears in a query key, URL, or log. Unusable invites show an
 * error immediately and let the user enter another code; transient failures
 * (network errors, 429) keep the invite and offer a retry.
 *
 * `POST /v1/staff-invites/redeem` is still the join endpoint until 19.2:
 * - new here: redeem creates the account, then we sign in;
 * - has an account: sign in FIRST, then redeem. Redeeming directly would turn a
 *   mistyped email into a new account;
 * - already signed in: confirm with the password, then redeem.
 */
"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Banner } from "@/components/banner";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { Button } from "@/components/ui/button";
import { useMe } from "@/features/auth/hooks/use-me";
import { useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/client";
import { useSessionState } from "@/lib/session/use-session-state";
import { usePreviewStaffInvite } from "../hooks/staff-profile-hooks";
import { InviteAccountForm } from "./invite-account-form";
import { InviteRedeemForm } from "./invite-redeem-form";
import { useInviteErrorText } from "./use-invite-error-text";

function isUnusableInviteError(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.code === "INVALID_INVITE" || error.status === 400)
  );
}

export function InviteWelcome({
  code,
  onChangeCode,
  onFinished,
}: {
  code: string;
  /** The invite was unusable; forget it and return to code entry. */
  onChangeCode: () => void;
  /** The invite was used or declined; forget it. This component navigates. */
  onFinished: () => void;
}) {
  const t = useTranslations("InviteRedeem");
  const tCommon = useTranslations("Auth.common");
  const format = useFormatter();
  const router = useRouter();
  const queryClient = useQueryClient();
  const inviteErrorText = useInviteErrorText();
  const signedIn = useSessionState().status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const preview = usePreviewStaffInvite();
  const previewMutate = preview.mutate;
  const requestedCodeRef = useRef<string | null>(null);
  // The chosen path stays mounted while it signs the person in; otherwise the
  // session change would replace the form in the middle of its own submit.
  const [path, setPath] = useState<"login" | "register" | null>(null);

  useEffect(() => {
    if (requestedCodeRef.current === code) return;
    requestedCodeRef.current = code;
    previewMutate({ code });
  }, [code, previewMutate]);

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

  if (preview.isIdle || preview.isPending) {
    return <PosOsLoader label={t("previewLoading")} inline />;
  }

  if (preview.isError) {
    const unusable = isUnusableInviteError(preview.error);
    return (
      <div
        data-invite-welcome="true"
        data-invite-preview-state={unusable ? "unusable" : "error"}
        className="flex min-w-0 flex-col gap-5"
      >
        <Banner
          variant="error"
          className="min-w-0 break-words [overflow-wrap:anywhere]"
          title={unusable ? t("previewUnusable") : t("previewFailed")}
          description={unusable ? undefined : inviteErrorText(preview.error)}
        />
        <div className="flex flex-col gap-3">
          {unusable ? (
            <Button size="lg" onClick={onChangeCode}>
              {t("enterAnotherCode")}
            </Button>
          ) : (
            <Button size="lg" onClick={() => previewMutate({ code })}>
              {t("retry")}
            </Button>
          )}
        </div>
        <div className="flex flex-col gap-2 border-t pt-4">
          <Button size="lg" variant="ghost" onClick={decline}>
            {t("decline")}
          </Button>
        </div>
      </div>
    );
  }

  const { businessName, role, expiresAt } = preview.data;
  const roleLabel = role === "CASHIER" ? t("roleCashier") : t("roleWaiter");
  const expiresLabel = format.dateTime(new Date(expiresAt), {
    dateStyle: "medium",
  });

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
        className="min-w-0 break-words [overflow-wrap:anywhere]"
        title={t("welcomeTitleNamed", { businessName, role: roleLabel })}
        description={`${t("welcomeBody")} ${t("welcomeExpires", { date: expiresLabel })}`}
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
