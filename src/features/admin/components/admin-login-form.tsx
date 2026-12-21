/*
 * Admin login form (Web PLAN 9.1). Controlled by react-hook-form + zod
 * with the same backend-mirrored limits as the user login (the admin
 * login request has the same email/password rules). The only network
 * path is the admin login mutation hook, which calls our
 * `/api/admin/auth/login` handler and adopts the access token into
 * the admin session on success.
 */
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRef, useState, useMemo } from "react";
import { useForm } from "react-hook-form";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { mapAuthError } from "@/features/auth/auth-errors";
import { useAuthErrorText } from "@/features/auth/components/use-auth-error-text";
import {
  AuthPasswordField,
  AuthTextField,
} from "@/features/auth/components/form-fields";
import {
  createLoginSchema,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  type LoginValues,
} from "@/features/auth/schemas";
import { useAdminLogin } from "../hooks/use-admin-login";

export function AdminLoginForm() {
  const t = useTranslations("Auth.login");
  const tCommon = useTranslations("Auth.common");
  const tValidation = useTranslations("Auth.validation");
  const errorText = useAuthErrorText();
  const router = useRouter();
  const login = useAdminLogin();
  const [formError, setFormError] = useState<string | null>(null);
  // Synchronous double-submit latch: a re-entrant submit in the same tick
  // must see it immediately, which React state (batched) cannot guarantee.
  const submittingRef = useRef(false);

  const schema = useMemo(
    () =>
      createLoginSchema({
        nameTooShort: tValidation("nameTooShort", { min: 2 }),
        nameTooLong: tValidation("nameTooLong", { max: 80 }),
        emailInvalid: tValidation("emailInvalid"),
        emailTooLong: tValidation("emailTooLong", { max: 254 }),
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

  // eslint-disable-next-line react-hooks/refs -- the latch is read only inside this submit event handler, never during render output
  const onSubmit = handleSubmit(async (values) => {
    if (submittingRef.current) {
      return;
    }
    submittingRef.current = true;
    setFormError(null);
    try {
      await login.mutateAsync({
        email: values.email,
        password: values.password,
      });
      // The admin session was adopted by the login hook; send the
      // admin surface to its overview.
      router.push("/admin");
    } catch (error) {
      setFormError(errorText(mapAuthError(error, "login")));
    } finally {
      submittingRef.current = false;
      resetField("password");
    }
  });

  return (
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
      <Button
        type="submit"
        size="lg"
        disabled={pending}
        className="w-full sm:w-auto"
      >
        {pending ? t("submitting") : t("submit")}
      </Button>
    </form>
  );
}
