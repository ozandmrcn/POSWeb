/*
 * Reset-password form (Web PLAN 3.6). The email and one-time code are sent
 * together with the new password; success returns the user to sign in because
 * the backend revokes all previous sessions.
 */
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { KeyRound, LoaderCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { mapAuthError } from "../auth-errors";
import { useResetPassword } from "../hooks/use-reset-password";
import {
  createResetPasswordSchema,
  EMAIL_MAX_LENGTH,
  type ResetPasswordValues,
} from "../schemas";
import { AuthPasswordField, AuthTextField } from "./form-fields";
import { useAuthErrorText } from "./use-auth-error-text";

export function ResetPasswordForm() {
  const t = useTranslations("Auth.reset");
  const tCommon = useTranslations("Auth.common");
  const tValidation = useTranslations("Auth.validation");
  const errorText = useAuthErrorText();
  const resetPassword = useResetPassword();
  const [formError, setFormError] = useState<string | null>(null);
  const [completed, setCompleted] = useState(false);
  const schema = useMemo(
    () =>
      createResetPasswordSchema(
        {
          nameTooShort: tValidation("nameTooShort", { min: 2 }),
          nameTooLong: tValidation("nameTooLong", { max: 80 }),
          emailInvalid: tValidation("emailInvalid"),
          emailTooLong: tValidation("emailTooLong", { max: EMAIL_MAX_LENGTH }),
          passwordTooShort: tValidation("passwordTooShort", { min: 8 }),
          passwordTooLong: tValidation("passwordTooLong", { max: 128 }),
        },
        tValidation("codeInvalid"),
      ),
    [tValidation],
  );
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordValues>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await resetPassword.mutateAsync(values);
      setCompleted(true);
    } catch (error) {
      setFormError(errorText(mapAuthError(error, "reset")));
    }
  });

  if (completed) {
    return (
      <div className="flex flex-col gap-5">
        <Banner variant="success" title={t("success")} />
        <Link
          href="/login"
          className="inline-flex min-h-12 items-center justify-center rounded-xl bg-primary px-5 py-3 text-base font-medium text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {t("loginLink")}
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      {formError && <Banner variant="error" title={formError} />}
      <AuthTextField
        label={tCommon("email")}
        error={errors.email?.message}
        type="email"
        autoComplete="email"
        inputMode="email"
        disabled={resetPassword.isPending}
        inputProps={register("email")}
      />
      <AuthTextField
        label={t("code")}
        error={errors.code?.message}
        type="text"
        autoComplete="one-time-code"
        inputMode="numeric"
        disabled={resetPassword.isPending}
        inputProps={register("code")}
      />
      <AuthPasswordField
        label={t("newPassword")}
        error={errors.newPassword?.message}
        hint={t("passwordHint")}
        autoComplete="new-password"
        disabled={resetPassword.isPending}
        showLabel={tCommon("showPassword")}
        hideLabel={tCommon("hidePassword")}
        inputProps={register("newPassword")}
      />
      <Button type="submit" size="lg" disabled={resetPassword.isPending}>
        {resetPassword.isPending ? (
          <LoaderCircle aria-hidden="true" className="animate-spin" />
        ) : (
          <KeyRound aria-hidden="true" />
        )}
        {resetPassword.isPending ? t("submitting") : t("submit")}
      </Button>
      <Link
        href="/login"
        className="touch-target inline-flex items-center justify-center text-base font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {t("loginLink")}
      </Link>
    </form>
  );
}
