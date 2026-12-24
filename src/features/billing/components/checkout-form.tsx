/*
 * Hosted checkout initializer (Web PLAN 4.2). It collects only the
 * iyzico-initialization fields required by the backend, then hands the
 * provider-owned HTML form to the payment route. Card data is never collected
 * or validated by this component.
 */
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import type { ApiError } from "@/lib/api/client";
import type { StartSubscriptionRequest } from "@/lib/api/types";
import { useRouter } from "@/i18n/navigation";
import { planKeys } from "../keys";
import { useStartSubscription } from "../hooks/use-start-subscription";
import { createCheckoutSchema, type CheckoutFormValues } from "../schemas";
import { useQueryClient } from "@tanstack/react-query";

function getCheckoutErrorKey(
  error: unknown,
): "active" | "invalid" | "provider" | "generic" {
  if (typeof error === "object" && error !== null && "status" in error) {
    const status = (error as ApiError).status;
    if (status === 409) return "active";
    if (status === 422) return "invalid";
    if (status === 503) return "provider";
  }
  return "generic";
}

function Field({
  label,
  error,
  inputProps,
  type = "text",
  inputMode,
  autoComplete,
}: {
  label: string;
  error?: string;
  inputProps: Record<string, unknown>;
  type?: string;
  inputMode?: "text" | "email" | "tel" | "numeric";
  autoComplete?: string;
}) {
  return (
    <label className="flex min-w-0 flex-col gap-2 text-base font-medium">
      <span>{label}</span>
      <input
        {...inputProps}
        type={type}
        inputMode={inputMode}
        autoComplete={autoComplete}
        className="min-h-12 min-w-0 rounded-2xl border bg-background px-4 text-base outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring"
      />
      {error && (
        <span className="text-sm font-normal text-destructive">{error}</span>
      )}
    </label>
  );
}

export function CheckoutForm({
  businessId,
  planCode,
  renewal = false,
}: {
  businessId: string | null;
  planCode: string;
  renewal?: boolean;
}) {
  const t = useTranslations("SubscriptionPage");
  const router = useRouter();
  const queryClient = useQueryClient();
  const mutation = useStartSubscription({ businessId });
  const [errorKey, setErrorKey] = useState<ReturnType<
    typeof getCheckoutErrorKey
  > | null>(null);
  const schema = useMemo(
    () =>
      createCheckoutSchema({
        required: t("checkoutValidation.required"),
        invalid: t("checkoutValidation.invalid"),
      }),
    [t],
  );
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { country: "Turkey", zipCode: "" },
  });

  const labels = useMemo(
    () => ({
      name: t("checkoutFields.name"),
      surname: t("checkoutFields.surname"),
      email: t("checkoutFields.email"),
      gsmNumber: t("checkoutFields.gsmNumber"),
      identityNumber: t("checkoutFields.identityNumber"),
      address: t("checkoutFields.address"),
      contactName: t("checkoutFields.contactName"),
      city: t("checkoutFields.city"),
      country: t("checkoutFields.country"),
      zipCode: t("checkoutFields.zipCode"),
    }),
    [t],
  );

  const onSubmit = handleSubmit(async (values) => {
    setErrorKey(null);
    const input: StartSubscriptionRequest = {
      planCode,
      ...(renewal ? { renewal: true } : {}),
      ...(businessId ? { businessId } : {}),
      name: values.name,
      surname: values.surname,
      email: values.email,
      gsmNumber: values.gsmNumber,
      identityNumber: values.identityNumber,
      billingAddress: {
        address: values.address,
        contactName: values.contactName,
        city: values.city,
        country: values.country,
        ...(values.zipCode ? { zipCode: values.zipCode } : {}),
      },
    };
    try {
      const checkout = await mutation.mutateAsync({ input });
      queryClient.setQueryData(planKeys.checkout(businessId), checkout);
      router.push("/payment");
    } catch (error) {
      setErrorKey(getCheckoutErrorKey(error));
    }
  });

  const pending = mutation.isPending;
  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="mt-6 grid grid-cols-1 min-w-0 gap-4 sm:grid-cols-2"
    >
      {errorKey && (
        <div className="sm:col-span-2">
          <Banner
            variant="error"
            title={t(`checkoutErrors.${errorKey}`)}
            description={t("checkoutErrors.body")}
          />
        </div>
      )}
      <Field
        label={labels.name}
        error={errors.name?.message}
        inputProps={register("name")}
        autoComplete="given-name"
      />
      <Field
        label={labels.surname}
        error={errors.surname?.message}
        inputProps={register("surname")}
        autoComplete="family-name"
      />
      <Field
        label={labels.email}
        error={errors.email?.message}
        inputProps={register("email")}
        type="email"
        inputMode="email"
        autoComplete="email"
      />
      <Field
        label={labels.gsmNumber}
        error={errors.gsmNumber?.message}
        inputProps={register("gsmNumber")}
        inputMode="tel"
        autoComplete="tel"
      />
      <Field
        label={labels.identityNumber}
        error={errors.identityNumber?.message}
        inputProps={register("identityNumber")}
        inputMode="numeric"
        autoComplete="off"
      />
      <Field
        label={labels.contactName}
        error={errors.contactName?.message}
        inputProps={register("contactName")}
        autoComplete="name"
      />
      <div className="sm:col-span-2">
        <Field
          label={labels.address}
          error={errors.address?.message}
          inputProps={register("address")}
          autoComplete="street-address"
        />
      </div>
      <Field
        label={labels.city}
        error={errors.city?.message}
        inputProps={register("city")}
        autoComplete="address-level2"
      />
      <Field
        label={labels.country}
        error={errors.country?.message}
        inputProps={register("country")}
        autoComplete="country-name"
      />
      <Field
        label={labels.zipCode}
        error={errors.zipCode?.message}
        inputProps={register("zipCode")}
        inputMode="numeric"
        autoComplete="postal-code"
      />
      <div className="sm:col-span-2 flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">
          {t("checkoutNoCardData")}
        </p>
        <Button
          type="submit"
          size="lg"
          disabled={pending}
          className="w-full sm:w-auto"
        >
          {pending ? t("checkoutSubmitting") : t("checkoutSubmit")}
        </Button>
      </div>
    </form>
  );
}
