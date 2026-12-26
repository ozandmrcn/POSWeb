/*
 * Normal sign-in or registration rendered inside the invite welcome screen.
 * Keeps the invite mounted so after authentication the same screen shows one
 * "Join business" button using `POST /v1/staff-invites/accept` — no password
 * is ever requested again.
 */
"use client";

import { GoogleSignIn } from "@/features/auth/components/google-sign-in";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import { mapAuthError } from "@/features/auth/auth-errors";
import {
  AuthPasswordField,
  AuthTextField,
} from "@/features/auth/components/form-fields";
import { useAuthErrorText } from "@/features/auth/components/use-auth-error-text";
import { useLogin } from "@/features/auth/hooks/use-login";
import { useRegister } from "@/features/auth/hooks/use-register";
import {
  createLoginSchema,
  createRegisterSchema,
  EMAIL_MAX_LENGTH,
  NAME_MAX_LENGTH,
  NAME_MIN_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  type LoginValues,
  type RegisterValues,
} from "@/features/auth/schemas";

export function InviteLoginForm({
  onAuthenticated,
}: {
  onAuthenticated: () => void;
}) {
  const t = useTranslations("Auth.login");
  const tCommon = useTranslations("Auth.common");
  const tValidation = useTranslations("Auth.validation");
  const errorText = useAuthErrorText();
  const login = useLogin();
  const [formError, setFormError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const schema = useMemo(
    () =>
      createLoginSchema({
        nameTooShort: tValidation("nameTooShort", { min: NAME_MIN_LENGTH }),
        nameTooLong: tValidation("nameTooLong", { max: NAME_MAX_LENGTH }),
        emailInvalid: tValidation("emailInvalid"),
        emailTooLong: tValidation("emailTooLong", { max: EMAIL_MAX_LENGTH }),
        passwordTooShort: tValidation("passwordTooShort", {
          min: PASSWORD_MIN_LENGTH,
        }),
        passwordTooLong: tValidation("passwordTooLong", {
          max: PASSWORD_MAX_LENGTH,
        }),
      }),
    [tValidation],
  );

  const {
    register,
    handleSubmit,
    resetField,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
  });

  const pending = login.isPending;

  // eslint-disable-next-line react-hooks/refs -- synchronous latch read only inside submit handler
  const onSubmit = handleSubmit(async (values) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setFormError(null);
    try {
      await login.mutateAsync({
        email: values.email,
        password: values.password,
      });
      onAuthenticated();
    } catch (error) {
      setFormError(errorText(mapAuthError(error, "login")));
    } finally {
      resetField("password");
      submittingRef.current = false;
    }
  });

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <form
        onSubmit={onSubmit}
        noValidate
        className="flex min-w-0 flex-col gap-5"
      >
        {formError && <Banner variant="error" title={formError} />}
        <AuthTextField
          label={tCommon("email")}
          error={errors.email?.message}
          type="email"
          autoComplete="email"
          inputMode="email"
          disabled={pending}
          inputProps={register("email")}
        />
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
          {pending ? t("submitting") : t("submit")}
        </Button>
      </form>
      <GoogleSignIn onAuthenticated={() => onAuthenticated()} />
    </div>
  );
}

export function InviteRegisterForm({
  onAuthenticated,
}: {
  onAuthenticated: () => void;
}) {
  const t = useTranslations("Auth.register");
  const tCommon = useTranslations("Auth.common");
  const tValidation = useTranslations("Auth.validation");
  const errorText = useAuthErrorText();
  const registerMutation = useRegister();
  const login = useLogin();
  const [formError, setFormError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const schema = useMemo(
    () =>
      createRegisterSchema({
        nameTooShort: tValidation("nameTooShort", { min: NAME_MIN_LENGTH }),
        nameTooLong: tValidation("nameTooLong", { max: NAME_MAX_LENGTH }),
        emailInvalid: tValidation("emailInvalid"),
        emailTooLong: tValidation("emailTooLong", { max: EMAIL_MAX_LENGTH }),
        passwordTooShort: tValidation("passwordTooShort", {
          min: PASSWORD_MIN_LENGTH,
        }),
        passwordTooLong: tValidation("passwordTooLong", {
          max: PASSWORD_MAX_LENGTH,
        }),
      }),
    [tValidation],
  );

  const {
    register,
    handleSubmit,
    resetField,
    formState: { errors },
  } = useForm<RegisterValues>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
  });

  const pending = registerMutation.isPending || login.isPending;

  // eslint-disable-next-line react-hooks/refs -- synchronous latch read only inside submit handler
  const onSubmit = handleSubmit(async (values) => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setFormError(null);
    const credentials = { email: values.email, password: values.password };
    try {
      await registerMutation.mutateAsync(values);
    } catch (error) {
      setFormError(errorText(mapAuthError(error, "register")));
      resetField("password");
      submittingRef.current = false;
      return;
    }
    resetField("password");
    try {
      await login.mutateAsync(credentials);
      onAuthenticated();
    } catch (error) {
      setFormError(errorText(mapAuthError(error, "login")));
    } finally {
      submittingRef.current = false;
    }
  });

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <form
        onSubmit={onSubmit}
        noValidate
        className="flex min-w-0 flex-col gap-5"
      >
        {formError && <Banner variant="error" title={formError} />}
        <AuthTextField
          label={t("name")}
          error={errors.name?.message}
          type="text"
          autoComplete="name"
          disabled={pending}
          inputProps={register("name")}
        />
        <AuthTextField
          label={tCommon("email")}
          error={errors.email?.message}
          type="email"
          autoComplete="email"
          inputMode="email"
          disabled={pending}
          inputProps={register("email")}
        />
        <AuthPasswordField
          label={tCommon("password")}
          error={errors.password?.message}
          hint={t("passwordHint", { min: PASSWORD_MIN_LENGTH })}
          autoComplete="new-password"
          disabled={pending}
          showLabel={tCommon("showPassword")}
          hideLabel={tCommon("hidePassword")}
          inputProps={register("password")}
        />
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? t("submitting") : t("submit")}
        </Button>
      </form>
      <GoogleSignIn onAuthenticated={() => onAuthenticated()} />
    </div>
  );
}
