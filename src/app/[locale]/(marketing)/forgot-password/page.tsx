/*
 * Forgot-password page (Web PLAN 3.6). This public auth screen requests a
 * one-time code without exposing account existence in its UI.
 */
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { QueryProvider } from "@/components/providers/query-provider";
import { ForgotPasswordForm } from "@/features/auth/components/forgot-password-form";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = await getTranslations("Auth.forgot");
  return {
    title: t("title"),
    robots: { index: false, follow: false },
    alternates: {
      canonical: `/${locale}/forgot-password`,
      languages: {
        en: "/en/forgot-password",
        tr: "/tr/forgot-password",
        "x-default": "/en/forgot-password",
      },
    },
  };
}

export default async function ForgotPasswordPage() {
  const t = await getTranslations("Auth.forgot");
  return (
    <main className="mx-auto min-w-0 max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <section className="mx-auto min-w-0 w-full max-w-md rounded-3xl border bg-card p-5 text-card-foreground sm:p-8">
        <h1 className="text-3xl font-semibold break-words">{t("title")}</h1>
        <p className="mt-2 text-base break-words text-muted-foreground">
          {t("subtitle")}
        </p>
        <div className="mt-6 min-w-0">
          <QueryProvider>
            <ForgotPasswordForm />
          </QueryProvider>
        </div>
      </section>
    </main>
  );
}
