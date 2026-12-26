/*
 * Answer to one invite. It stays on screen until the person joins or declines.
 *
 * On mount, `POST /v1/staff-invites/preview` checks the code and returns the
 * business name, invited role, and expiry date. The code is sent in the POST
 * body and never appears in a query key, URL, or log. Unusable invites show an
 * error immediately and let the user enter another code; transient failures
 * (network errors, 429) keep the invite and offer a retry.
 *
 * Joining uses `POST /v1/staff-invites/accept` (Phase 19.2, backend 20.2):
 * - signed out: "Create account" or "Sign in" uses normal auth while keeping
 *   the invite on screen;
 * - signed in: one "Join business" button accepts the invite, switches to the
 *   returned business, and opens `/dashboard` (or `/signed-in` if switching
 *   fails because the membership already exists).
 */
"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Banner } from "@/components/banner";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { Button } from "@/components/ui/button";
import { useMe } from "@/features/auth/hooks/use-me";
import { useSwitchBusiness } from "@/features/businesses/hooks/use-switch-business";
import { useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/client";
import { useSessionState } from "@/lib/session/use-session-state";
import {
  useAcceptStaffInvite,
  usePreviewStaffInvite,
} from "../hooks/staff-profile-hooks";
import { InviteLoginForm, InviteRegisterForm } from "./invite-auth-form";
import { useInviteErrorText } from "./use-invite-error-text";

function isUnusableInviteError(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.code === "INVALID_INVITE" || error.status === 400)
  );
}

function extractAlreadyMemberBusinessId(error: unknown): string | null {
  if (!(error instanceof ApiError) || error.code !== "ALREADY_MEMBER") {
    return null;
  }
  const details = error.details;
  if (details && typeof details === "object" && "businessId" in details) {
    const id = (details as { businessId?: unknown }).businessId;
    return typeof id === "string" && id.length > 0 ? id : null;
  }
  return null;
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
  const accept = useAcceptStaffInvite();
  const switchBusiness = useSwitchBusiness();
  const previewMutate = preview.mutate;
  const requestedCodeRef = useRef<string | null>(null);
  const joiningRef = useRef(false);
  const [path, setPath] = useState<"login" | "register" | null>(null);
  const [acceptError, setAcceptError] = useState<string | null>(null);
  const [alreadyMemberBusinessId, setAlreadyMemberBusinessId] = useState<
    string | null
  >(null);
  const [unusableOnAccept, setUnusableOnAccept] = useState(false);
  const [phone, setPhone] = useState("");

  useEffect(() => {
    if (requestedCodeRef.current === code) return;
    requestedCodeRef.current = code;
    previewMutate({ code });
  }, [code, previewMutate]);

  const decline = () => {
    onFinished();
    router.push(signedIn ? "/signed-in" : "/");
  };

  const openBusiness = async (businessId: string) => {
    try {
      await switchBusiness.mutateAsync({ businessId });
      onFinished();
      router.push("/dashboard");
    } catch {
      // The person is already a member; let the workspace chooser take over.
      onFinished();
      void queryClient.invalidateQueries({ queryKey: ["business"] });
      router.push("/signed-in");
    }
  };

  const handleJoin = async () => {
    if (joiningRef.current) return;
    joiningRef.current = true;
    setAcceptError(null);
    setAlreadyMemberBusinessId(null);
    setUnusableOnAccept(false);
    try {
      const result = await accept.mutateAsync({
        code,
        ...(phone.trim() && { phone: phone.trim() }),
      });
      void queryClient.invalidateQueries({ queryKey: ["business"] });
      await openBusiness(result.businessId);
    } catch (error) {
      setAcceptError(inviteErrorText(error));
      setAlreadyMemberBusinessId(extractAlreadyMemberBusinessId(error));
      if (isUnusableInviteError(error)) {
        setUnusableOnAccept(true);
      }
    } finally {
      joiningRef.current = false;
    }
  };

  const joining = accept.isPending || switchBusiness.isPending;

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
  const roleLabel = t(
    role === "MANAGER"
      ? "roleManager"
      : role === "CASHIER"
        ? "roleCashier"
        : "roleWaiter",
  );
  const expiresLabel = format.dateTime(new Date(expiresAt), {
    dateStyle: "medium",
  });

  let step;
  if (path === "register") {
    step = <InviteRegisterForm onAuthenticated={() => setPath(null)} />;
  } else if (path === "login") {
    step = <InviteLoginForm onAuthenticated={() => setPath(null)} />;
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
        <div className="flex min-w-0 flex-col gap-4">
          {acceptError && (
            <Banner
              variant="error"
              className="min-w-0 break-words [overflow-wrap:anywhere]"
              title={acceptError}
            />
          )}
          <p className="text-base break-words text-muted-foreground">
            {t("signedInAs", { email: me.data.userEmail })}
          </p>
          {preview.data.requirePhone && !alreadyMemberBusinessId && (
            <label className="block text-sm font-medium">
              {t("phoneLabel")}
              <input
                type="tel"
                autoComplete="tel"
                maxLength={32}
                required
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base"
              />
            </label>
          )}
          {alreadyMemberBusinessId ? (
            <Button
              size="lg"
              disabled={joining}
              onClick={() => void openBusiness(alreadyMemberBusinessId)}
            >
              {t("openBusiness")}
            </Button>
          ) : unusableOnAccept ? (
            <Button size="lg" onClick={onChangeCode}>
              {t("enterAnotherCode")}
            </Button>
          ) : (
            <Button
              size="lg"
              disabled={joining || (preview.data.requirePhone && !phone.trim())}
              onClick={() => void handleJoin()}
            >
              {joining ? t("joining") : t("join")}
            </Button>
          )}
        </div>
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
