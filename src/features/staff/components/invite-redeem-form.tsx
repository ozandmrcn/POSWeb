/*
 * Invite redemption form (Web PLAN 7.2).
 *
 * Redeems a staff invite code as a new account: the form collects the
 * invite code plus name, email and password, calls `useRedeemStaffInvite`
 * (`POST /v1/staff-invites/redeem` with `withAuth: false`, so no session
 * is required), then auto-logs in through `useLogin` and redirects to
 * `/signed-in`. On any failure a generic error banner is shown so backend
 * error codes never leak to the UI.
 */
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useMemo, useRef, useState } from "react";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { useLogin } from "@/features/auth/hooks/use-login";
import {
  EMAIL_MAX_LENGTH,
  NAME_MAX_LENGTH,
  NAME_MIN_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from "@/features/auth/schemas";
import {
  AuthPasswordField,
  AuthTextField,
} from "@/features/auth/components/form-fields";
import { useRedeemStaffInvite } from "../hooks/staff-profile-hooks";

interface InviteRedeemValues {
  code: string;
  name: string;
  email: string;
  password: string;
}

export function InviteRedeemForm() {
  const t = useTranslations("InviteRedeem");
  const tCommon = useTranslations("Auth.common");
  const tValidation = useTranslations("Auth.validation");
  const router = useRouter();
  const redeem = useRedeemStaffInvite();
  const login = useLogin();
  const [formError, setFormError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const schema = useMemo(
    () =>
      z.object({
        code: z
          .string()
          .trim()
          .min(1, { message: t("codeInvalid") }),
        name: z
          .string()
          .trim()
          .min(NAME_MIN_LENGTH, {
            message: tValidation("nameTooShort", { min: NAME_MIN_LENGTH }),
          })
          .max(NAME_MAX_LENGTH, {
            message: tValidation("nameTooLong", { max: NAME_MAX_LENGTH }),
          }),
        email: z
          .string()
          .trim()
          .min(1, { message: tValidation("emailInvalid") })
          .max(EMAIL_MAX_LENGTH, {
            message: tValidation("emailTooLong", { max: EMAIL_MAX_LENGTH }),
          })
          .pipe(z.email({ message: tValidation("emailInvalid") })),
        password: z
          .string()
          .min(PASSWORD_MIN_LENGTH, {
            message: tValidation("passwordTooShort", {
              min: PASSWORD_MIN_LENGTH,
            }),
          })
          .max(PASSWORD_MAX_LENGTH, {
            message: tValidation("passwordTooLong", {
              max: PASSWORD_MAX_LENGTH,
            }),
          }),
      }),
    [t, tValidation],
  );

  const {
    register,
    handleSubmit,
    resetField,
    formState: { errors },
  } = useForm<InviteRedeemValues>({ resolver: zodResolver(schema) });

  const pending = redeem.isPending || login.isPending;

  // eslint-disable-next-line react-hooks/refs -- the latch is read only inside this submit event handler, never during render output
  const onSubmit = handleSubmit(async (values) => {
    if (submittingRef.current) {
      return;
    }
    submittingRef.current = true;
    setFormError(null);
    try {
      await redeem.mutateAsync(values);
      const credentials = { email: values.email, password: values.password };
      resetField("password");
      try {
        await login.mutateAsync(credentials);
        router.push("/signed-in");
      } catch {
        router.push({
          pathname: "/login",
          query: { notice: "account-created" },
        });
      }
    } catch {
      setFormError(t("generic"));
      resetField("password");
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
      <AuthTextField
        label={t("code")}
        error={errors.code?.message}
        type="text"
        autoComplete="off"
        disabled={pending}
        inputProps={register("code")}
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
    </form>
  );
}
