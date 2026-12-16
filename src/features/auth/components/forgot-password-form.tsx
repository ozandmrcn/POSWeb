/*
 * Forgot-password form (Web PLAN 3.6). It always shows the same accepted
 * result after a valid request, while a disabled mail provider gets a clear
 * translated explanation.
 */
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle, MailCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { mapAuthError } from "../auth-errors";
import { useForgotPassword } from "../hooks/use-forgot-password";
import {
  createForgotPasswordSchema,
  type ForgotPasswordValues,
  EMAIL_MAX_LENGTH,
} from "../schemas";
import { AuthTextField } from "./form-fields";
import { useAuthErrorText } from "./use-auth-error-text";

export function ForgotPasswordForm() {
  const t = useTranslations("Auth.forgot");
  const tCommon = useTranslations("Auth.common");
  const tValidation = useTranslations("Auth.validation");
  const errorText = useAuthErrorText();
  const forgotPassword = useForgotPassword();
  const [formError, setFormError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const schema = useMemo(
    () =>
      createForgotPasswordSchema({
        nameTooShort: tValidation("nameTooShort", { min: 2 }),
        nameTooLong: tValidation("nameTooLong", { max: 80 }),
        emailInvalid: tValidation("emailInvalid"),
        emailTooLong: tValidation("emailTooLong", { max: EMAIL_MAX_LENGTH }),
        passwordTooShort: tValidation("passwordTooShort", { min: 8 }),
        passwordTooLong: tValidation("passwordTooLong", { max: 128 }),
      }),
    [tValidation],
  );
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordValues>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await forgotPassword.mutateAsync({ email: values.email });
      setSubmitted(true);
    } catch (error) {
      setFormError(errorText(mapAuthError(error, "forgot")));
    }
  });

  if (submitted) {
    return (
      <div className="flex flex-col gap-5">
        <Banner variant="success" title={t("success")}>
          <p className="text-base text-muted-foreground">{t("successBody")}</p>
        </Banner>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Link
            href="/reset-password"
            className="inline-flex min-h-12 items-center justify-center rounded-xl bg-primary px-5 py-3 text-base font-medium text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {t("resetLink")}
          </Link>
          <Link
            href="/login"
            className="inline-flex min-h-12 items-center justify-center rounded-xl border px-5 py-3 text-base font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {t("loginLink")}
          </Link>
        </div>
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
        disabled={forgotPassword.isPending}
        inputProps={register("email")}
      />
      <Button type="submit" size="lg" disabled={forgotPassword.isPending}>
        {forgotPassword.isPending ? (
          <LoaderCircle aria-hidden="true" className="animate-spin" />
        ) : (
          <MailCheck aria-hidden="true" />
        )}
        {forgotPassword.isPending ? t("submitting") : t("submit")}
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
