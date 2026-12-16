/*
 * Signed-in password-change form (Web PLAN 3.6). The backend keeps the
 * current session active, so success can stay inside the profile app.
 */
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle, LockKeyhole } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import { mapAuthError } from "../auth-errors";
import { useChangePassword } from "../hooks/use-change-password";
import {
  createChangePasswordSchema,
  type ChangePasswordValues,
} from "../schemas";
import { AuthPasswordField } from "./form-fields";
import { useAuthErrorText } from "./use-auth-error-text";

export function ChangePasswordForm() {
  const t = useTranslations("Auth.change");
  const tCommon = useTranslations("Auth.common");
  const tValidation = useTranslations("Auth.validation");
  const errorText = useAuthErrorText();
  const changePassword = useChangePassword();
  const [formError, setFormError] = useState<string | null>(null);
  const [changed, setChanged] = useState(false);
  const schema = useMemo(
    () =>
      createChangePasswordSchema({
        nameTooShort: tValidation("nameTooShort", { min: 2 }),
        nameTooLong: tValidation("nameTooLong", { max: 80 }),
        emailInvalid: tValidation("emailInvalid"),
        emailTooLong: tValidation("emailTooLong", { max: 254 }),
        passwordTooShort: tValidation("passwordTooShort", { min: 8 }),
        passwordTooLong: tValidation("passwordTooLong", { max: 128 }),
      }),
    [tValidation],
  );
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ChangePasswordValues>({ resolver: zodResolver(schema) });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await changePassword.mutateAsync(values);
      reset();
      setChanged(true);
    } catch (error) {
      setFormError(errorText(mapAuthError(error, "change")));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      {changed && <Banner variant="success" title={t("success")} />}
      {formError && <Banner variant="error" title={formError} />}
      <AuthPasswordField
        label={t("currentPassword")}
        error={errors.currentPassword?.message}
        autoComplete="current-password"
        disabled={changePassword.isPending}
        showLabel={tCommon("showPassword")}
        hideLabel={tCommon("hidePassword")}
        inputProps={register("currentPassword")}
      />
      <AuthPasswordField
        label={t("newPassword")}
        error={errors.newPassword?.message}
        hint={t("passwordHint")}
        autoComplete="new-password"
        disabled={changePassword.isPending}
        showLabel={tCommon("showPassword")}
        hideLabel={tCommon("hidePassword")}
        inputProps={register("newPassword")}
      />
      <Button type="submit" size="lg" disabled={changePassword.isPending}>
        {changePassword.isPending ? (
          <LoaderCircle aria-hidden="true" className="animate-spin" />
        ) : (
          <LockKeyhole aria-hidden="true" />
        )}
        {changePassword.isPending ? t("submitting") : t("submit")}
      </Button>
    </form>
  );
}
