/*
 * Join with an existing account. Without `signedInEmail` it signs the person in
 * first, which proves that the account exists; only then is the invite redeemed
 * (see invite-welcome). With it, only the password is asked, because the redeem
 * endpoint identifies the account by email and password, not by the session.
 */
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import { mapAuthError } from "@/features/auth/auth-errors";
import {
  AuthPasswordField,
  AuthTextField,
} from "@/features/auth/components/form-fields";
import { useAuthErrorText } from "@/features/auth/components/use-auth-error-text";
import { useLogin } from "@/features/auth/hooks/use-login";
import { NAME_MAX_LENGTH, PASSWORD_MIN_LENGTH } from "@/features/auth/schemas";
import { useRedeemStaffInvite } from "../hooks/staff-profile-hooks";
import { useInviteErrorText } from "./use-invite-error-text";

interface AccountValues {
  email: string;
  password: string;
}

export function InviteAccountForm({
  code,
  signedInEmail,
  onJoined,
}: {
  code: string;
  signedInEmail?: string;
  onJoined: () => void;
}) {
  const t = useTranslations("InviteRedeem");
  const tCommon = useTranslations("Auth.common");
  const tValidation = useTranslations("Auth.validation");
  const authErrorText = useAuthErrorText();
  const inviteErrorText = useInviteErrorText();
  const login = useLogin();
  const redeem = useRedeemStaffInvite();
  const [formError, setFormError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const schema = useMemo(
    () =>
      z.object({
        email: z
          .string()
          .trim()
          .pipe(z.email({ message: tValidation("emailInvalid") })),
        password: z.string().min(PASSWORD_MIN_LENGTH, {
          message: tValidation("passwordTooShort", {
            min: PASSWORD_MIN_LENGTH,
          }),
        }),
      }),
    [tValidation],
  );
  const {
    register,
    handleSubmit,
    resetField,
    formState: { errors },
  } = useForm<AccountValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: signedInEmail ?? "", password: "" },
  });
  const pending = login.isPending || redeem.isPending;

  // eslint-disable-next-line react-hooks/refs -- the latch is read only inside this submit event handler, never during render output
  const onSubmit = handleSubmit(async ({ email, password }) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setFormError(null);
    try {
      if (!signedInEmail) {
        try {
          await login.mutateAsync({ email, password });
        } catch (error) {
          setFormError(authErrorText(mapAuthError(error, "login")));
          return;
        }
      }
      try {
        // The API requires a name but ignores it for an existing account.
        const name = email.slice(0, NAME_MAX_LENGTH);
        await redeem.mutateAsync({ code, name, email, password });
      } catch (error) {
        setFormError(inviteErrorText(error));
        return;
      }
      onJoined();
    } finally {
      resetField("password");
      submittingRef.current = false;
    }
  });

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="flex min-w-0 flex-col gap-5"
    >
      {formError && <Banner variant="error" title={formError} />}
      {signedInEmail ? (
        <p className="text-base break-words text-muted-foreground">
          {t("signedInAs", { email: signedInEmail })}
        </p>
      ) : (
        <AuthTextField
          label={tCommon("email")}
          error={errors.email?.message}
          type="email"
          autoComplete="email"
          inputMode="email"
          disabled={pending}
          inputProps={register("email")}
        />
      )}
      <AuthPasswordField
        label={tCommon("password")}
        error={errors.password?.message}
        autoComplete="current-password"
        disabled={pending}
        showLabel={tCommon("showPassword")}
        hideLabel={tCommon("hidePassword")}
        inputProps={register("password")}
      />
      <Button type="submit" size="lg" disabled={pending}>
        {pending
          ? t("submitting")
          : signedInEmail
            ? t("join")
            : t("loginAndJoin")}
      </Button>
    </form>
  );
}
