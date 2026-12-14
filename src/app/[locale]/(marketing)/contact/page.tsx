"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

const schema = z.object({
  name: z.string().min(1),
  email: z.email(),
  message: z.string().min(1),
});

type Values = z.infer<typeof schema>;

/*
 * Contact page (PLAN item 2.2). The backend has no contact endpoint, so the
 * form is validated client-side and only reports success locally; the final
 * destination is an open question for the owner.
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

  return (
    <main className="mx-auto min-w-0 max-w-6xl px-4 py-12">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="mt-6 flex flex-col gap-4"
      >
        <label className="flex flex-col gap-1">
          <span>{t("name")}</span>
          <input
            className="min-h-11 rounded-md border px-3 text-base"
            {...register("name")}
          />
          {errors.name && (
            <span className="text-sm text-destructive">
              {errors.name.message}
            </span>
          )}
        </label>
        <label className="flex flex-col gap-1">
          <span>{t("email")}</span>
          <input
            className="min-h-11 rounded-md border px-3 text-base"
            {...register("email")}
          />
          {errors.email && (
            <span className="text-sm text-destructive">
              {errors.email.message}
            </span>
          )}
        </label>
        <label className="flex flex-col gap-1">
          <span>{t("message")}</span>
          <textarea
            className="min-h-24 rounded-md border px-3 py-2 text-base"
            {...register("message")}
          />
          {errors.message && (
            <span className="text-sm text-destructive">
              {errors.message.message}
            </span>
          )}
        </label>
        <button
          type="submit"
          className="min-h-12 rounded-md bg-primary px-6 text-base font-medium text-primary-foreground"
        >
          {t("submit")}
        </button>
        {done && (
          <p className="text-base text-muted-foreground">{t("success")}</p>
        )}
      </form>
    </main>
  );
}
