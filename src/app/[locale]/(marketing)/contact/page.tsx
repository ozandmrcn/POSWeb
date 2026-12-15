"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Banner } from "@/components/banner";

const schema = z.object({
  name: z.string().min(1),
  email: z.email(),
  message: z.string().min(1),
});

type Values = z.infer<typeof schema>;

/*
 * Contact page (PLAN items 2.2 and 2.6). The backend has no contact endpoint,
 * so the form is validated client-side and only reports success locally; the
 * final destination is an open question for the owner. Item 2.6 wraps the
 * form in a brand card surface and aligns the fields with the shared input
 * tokens (44px targets, 16px text, visible focus ring); validation behavior
 * is unchanged.
 */
export default function ContactPage() {
  const t = useTranslations("ContactPage");
  const [done, setDone] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  const onSubmit = () => setDone(true);

  const fieldClassName =
    "min-h-11 w-full min-w-0 rounded-lg border bg-background px-3 text-base text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

  return (
    <main className="mx-auto min-w-0 max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
      <h1 className="text-4xl font-semibold break-words">{t("title")}</h1>
      <section className="mt-8 max-w-2xl rounded-3xl border bg-card p-6 text-card-foreground sm:p-8">
        <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
          <label className="flex min-w-0 flex-col gap-1">
            <span className="text-base font-medium">{t("name")}</span>
            <input className={fieldClassName} {...register("name")} />
            {errors.name && (
              <span className="text-base text-destructive">
                {errors.name.message}
              </span>
            )}
          </label>
          <label className="flex min-w-0 flex-col gap-1">
            <span className="text-base font-medium">{t("email")}</span>
            <input className={fieldClassName} {...register("email")} />
            {errors.email && (
              <span className="text-base text-destructive">
                {errors.email.message}
              </span>
            )}
          </label>
          <label className="flex min-w-0 flex-col gap-1">
            <span className="text-base font-medium">{t("message")}</span>
            <textarea
              className="min-h-24 w-full min-w-0 rounded-lg border bg-background px-3 py-2 text-base text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              {...register("message")}
            />
            {errors.message && (
              <span className="text-base text-destructive">
                {errors.message.message}
              </span>
            )}
          </label>
          <button
            type="submit"
            className="min-h-12 self-start rounded-lg bg-primary px-6 text-base font-medium text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {t("submit")}
          </button>
          {done && <Banner variant="success" title={t("success")} />}
        </form>
      </section>
    </main>
  );
}
