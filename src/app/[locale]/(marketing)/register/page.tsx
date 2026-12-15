/*
 * Register page (Web PLAN 3.3). Server component under the marketing
 * group (decision D1), mirroring the login page: noindex metadata with
 * locale alternates, the card shell, and the interactive
 * `RegisterPageContent` inside a page-scoped QueryProvider. Registering
 * creates the account only; the form auto-signs-in afterwards (D12) and
 * lands on the signed-in placeholder (D13).
 */
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { QueryProvider } from "@/components/providers/query-provider";
import { RegisterPageContent } from "@/features/auth/components/register-page-content";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = await getTranslations("Auth.register");

  return {
    title: t("title"),
    robots: { index: false, follow: false },
    alternates: {
      canonical: `/${locale}/register`,
      languages: {
        en: "/en/register",
        tr: "/tr/register",
        "x-default": "/en/register",
      },
    },
  };
}

export default async function RegisterPage() {
  const t = await getTranslations("Auth.register");

  return (
    <main className="mx-auto min-w-0 max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <section className="mx-auto min-w-0 w-full max-w-md rounded-3xl border bg-card p-5 text-card-foreground sm:p-8">
        <h1 className="text-3xl font-semibold break-words">{t("title")}</h1>
        <p className="mt-2 text-base break-words text-muted-foreground">
          {t("subtitle")}
        </p>
        <div className="mt-6 min-w-0">
          <QueryProvider>
            <RegisterPageContent />
          </QueryProvider>
        </div>
      </section>
    </main>
  );
}
