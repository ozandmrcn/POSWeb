/*
 * Register form (Web PLAN 3.3 / 19.4, owner decisions D12 + D19).
 *
 * The corporate / employee choice is saved locally as a plain preference
 * before routing so it survives a reload before the first business exists.
 * It is NEVER sent to `/v1/auth/register` or `/api/auth/login`.
 */
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import { Link, useRouter } from "@/i18n/navigation";
import { mapAuthError } from "../auth-errors";
import { useLogin } from "../hooks/use-login";
import { useRegister } from "../hooks/use-register";
import {
  getPostLoginTarget,
  readStoredAccountIntent,
  writeStoredAccountIntent,
  type AccountIntent,
} from "../role-routing";
import {
  createRegisterSchema,
  EMAIL_MAX_LENGTH,
  NAME_MAX_LENGTH,
  NAME_MIN_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  type RegisterValues,
} from "../schemas";
import { AccountIntentSelector } from "./account-intent-selector";
import { AuthPasswordField, AuthTextField } from "./form-fields";
import { useAuthErrorText } from "./use-auth-error-text";

export function RegisterForm() {
  const t = useTranslations("Auth.register");
  const tCommon = useTranslations("Auth.common");
  const tValidation = useTranslations("Auth.validation");
  const errorText = useAuthErrorText();
  const router = useRouter();
  const registerMutation = useRegister();
  const login = useLogin();
  const [formError, setFormError] = useState<string | null>(null);
  const [intent, setIntent] = useState<AccountIntent>(() =>
    readStoredAccountIntent(),
  );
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

  const handleIntentChange = (next: AccountIntent) => {
    setIntent(next);
    writeStoredAccountIntent(next);
  };

  // eslint-disable-next-line react-hooks/refs -- the latch is read only inside this submit event handler, never during render output
  const onSubmit = handleSubmit(async (values) => {
    if (submittingRef.current) {
      return;
    }
    submittingRef.current = true;
    setFormError(null);
    writeStoredAccountIntent(intent);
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
      const loginResponse = await login.mutateAsync(credentials);
      const target = getPostLoginTarget({
        activeBusinessId:
          typeof loginResponse.activeBusinessId === "string"
            ? loginResponse.activeBusinessId
            : null,
        userRole: null,
        membershipCount: loginResponse.businesses.length,
        intent,
        memberships: loginResponse.businesses.map((b) => ({
          businessId: b.businessId,
          role: b.role,
        })),
      });
      router.push(target.path);
    } catch {
      router.push({ pathname: "/login", query: { notice: "account-created" } });
    } finally {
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
      <AccountIntentSelector
        value={intent}
        onChange={handleIntentChange}
        disabled={pending}
        name="register-intent"
      />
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
      <Button
        type="submit"
        size="lg"
        disabled={pending}
        className="w-full sm:w-auto"
      >
        {pending ? t("submitting") : t("submit")}
      </Button>
      <p className="text-base text-muted-foreground">
        {t("hasAccount")}{" "}
        <Link
          href="/login"
          className="touch-target inline-flex items-center font-medium text-primary underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring hover:underline"
        >
          {t("loginLink")}
        </Link>
      </p>
    </form>
  );
}
