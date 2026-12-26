/*
 * Login form (Web PLAN 3.3 / 19.4, D19). Controlled by react-hook-form + zod;
 * a single email/password form without a corporate / employee selector.
 * Backend memberships decide where the user lands (dashboard for a single
 * membership, session center for zero or multiple memberships).
 */
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import { Link, useRouter } from "@/i18n/navigation";
import { mapAuthError } from "../auth-errors";
import { useLogin, type LoginResponse } from "../hooks/use-login";
import { meQueryOptions } from "../hooks/use-me";
import { getPostLoginTarget } from "../role-routing";
import {
  createLoginSchema,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  type LoginValues,
} from "../schemas";
import { AuthPasswordField, AuthTextField } from "./form-fields";
import { GoogleSignIn } from "./google-sign-in";
import { useAuthErrorText } from "./use-auth-error-text";

export function LoginForm() {
  const t = useTranslations("Auth.login");
  const tCommon = useTranslations("Auth.common");
  const tValidation = useTranslations("Auth.validation");
  const errorText = useAuthErrorText();
  const router = useRouter();
  const login = useLogin();
  const queryClient = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);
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

  /* Where a new session lands, after either way of signing in. */
  const openApp = async (loginResponse: LoginResponse) => {
    const meResponse = await queryClient.fetchQuery(
      meQueryOptions({ businessId: null }),
    );
    const activeBusinessId =
      meResponse.businessId && typeof meResponse.businessId === "string"
        ? meResponse.businessId
        : null;
    const target = getPostLoginTarget({
      activeBusinessId,
      userRole: meResponse.userRole,
      membershipCount: loginResponse.businesses.length,
      memberships: loginResponse.businesses.map((b) => ({
        businessId: b.businessId,
        role: b.role,
      })),
    });
    router.push(target.path);
  };

  // eslint-disable-next-line react-hooks/refs -- the latch is read only inside this submit event handler, never during render output
  const onSubmit = handleSubmit(async (values) => {
    if (submittingRef.current) {
      return;
    }
    submittingRef.current = true;
    setFormError(null);
    try {
      const loginResponse = await login.mutateAsync({
        email: values.email,
        password: values.password,
      });
      await openApp(loginResponse);
    } catch (error) {
      setFormError(errorText(mapAuthError(error, "login")));
    } finally {
      submittingRef.current = false;
      resetField("password");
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
        <Button
          type="submit"
          size="lg"
          disabled={pending}
          className="w-full sm:w-auto"
        >
          {pending ? t("submitting") : t("submit")}
        </Button>
      </form>
      <GoogleSignIn onAuthenticated={openApp} />
      <p className="text-base text-muted-foreground">
        <Link
          href="/forgot-password"
          className="touch-target inline-flex items-center font-medium text-primary underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring hover:underline"
        >
          {t("forgotPasswordLink")}
        </Link>{" "}
        {t("noAccount")}{" "}
        <Link
          href="/register"
          className="touch-target inline-flex items-center font-medium text-primary underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring hover:underline"
        >
          {t("registerLink")}
        </Link>
      </p>
    </div>
  );
}
