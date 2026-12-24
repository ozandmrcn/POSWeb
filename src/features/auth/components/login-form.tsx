/*
 * Login form (Web PLAN 3.3). Controlled by react-hook-form + zod with the
 * backend-mirrored limits from features/auth/schemas; the only network
 * path is the login mutation hook, which calls our `/api/auth/*` handler
 * and adopts the access token into the session on success. Failures are
 * translated through the single `mapAuthError` place and announced in a
 * form-level alert; a 401 always reads as the generic credentials message.
 * Double-submit is blocked twice: the submit button and inputs disable
 * while pending, and a synchronous ref guard drops re-entrant submits
 * (Enter key, double-tap) before they reach the mutation. The password
 * field is cleared after every attempt — the value only ever travels to
 * the login call.
 */
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRef, useState, useMemo } from "react";
import { useForm } from "react-hook-form";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import { Link, useRouter } from "@/i18n/navigation";
import { mapAuthError } from "../auth-errors";
import { useLogin } from "../hooks/use-login";
import { meQueryOptions } from "../hooks/use-me";
import { getPostLoginPath, type LoginIntent } from "../role-routing";
import {
  createLoginSchema,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  type LoginValues,
} from "../schemas";
import { AuthPasswordField, AuthTextField } from "./form-fields";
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
  const [intent, setIntent] = useState<LoginIntent>("owner");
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
      const loginResponse = await login.mutateAsync({
        email: values.email,
        password: values.password,
      });
      const meResponse = await queryClient.fetchQuery(
        meQueryOptions({ businessId: null }),
      );
      const activeBusinessId =
        meResponse.businessId && typeof meResponse.businessId === "string"
          ? meResponse.businessId
          : null;
      router.push(
        getPostLoginPath({
          activeBusinessId,
          userRole: meResponse.userRole,
          membershipCount: loginResponse.businesses.length,
        }),
      );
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
      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className="text-base font-medium">{t("intentLabel")}</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {(["owner", "staff"] as const).map((option) => (
            <label
              key={option}
              className="flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-base has-[:checked]:border-primary has-[:checked]:bg-primary/10"
            >
              <input
                type="radio"
                name="login-intent"
                value={option}
                checked={intent === option}
                onChange={() => setIntent(option)}
                disabled={pending}
                className="size-4 accent-primary"
              />
              <span>{t(`intent.${option}`)}</span>
            </label>
          ))}
        </div>
        <p className="text-sm text-muted-foreground">{t("intentHint")}</p>
      </fieldset>
      <Button
        type="submit"
        size="lg"
        disabled={pending}
        className="w-full sm:w-auto"
      >
        {pending ? t("submitting") : t("submit")}
      </Button>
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
    </form>
  );
}
