/*
 * Login page (Web PLAN 3.3). Server component under the marketing group
 * (decision D1): it owns the metadata (noindex — auth pages are not
 * marketing content and must stay out of indexes and the sitemap) and the
 * card shell, then hands interactivity to `LoginPageContent` inside a
 * QueryProvider scoped to this page so marketing pages outside auth do
 * not ship the query runtime. The `notice` segment parameter is read
 * from `searchParams` (a Promise under Cache Components) and validated
 * to the one known value the register auto-login fallback sends (D12);
 * anything else is ignored. Alternates mirror the home page pattern.
 */
import type { Metadata } from "next";
import { Suspense } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { QueryProvider } from "@/components/providers/query-provider";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import {
  LoginPageContent,
  type LoginNotice,
} from "@/features/auth/components/login-page-content";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = await getTranslations("Auth.login");

  return {
    title: t("title"),
    robots: { index: false, follow: false },
    alternates: {
      canonical: `/${locale}/login`,
      languages: {
        en: "/en/login",
        tr: "/tr/login",
        "x-default": "/en/login",
      },
    },
  };
}

type LoginSearchParams = Promise<{ notice?: string | string[] }>;

/*
 * Reads the (runtime) search params inside the Suspense boundary below:
 * under Cache Components an awaited `searchParams` outside Suspense
 * blocks prerendering of the whole route, while inside it the static
 * shell prerenders and only this body streams in.
 */
async function LoginBody({
  searchParams,
}: {
  searchParams: LoginSearchParams;
}) {
  const params = await searchParams;
  const notice: LoginNotice | undefined =
    params.notice === "account-created" ? "account-created" : undefined;

  return (
    <QueryProvider>
      <LoginPageContent notice={notice} />
    </QueryProvider>
  );
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: LoginSearchParams;
}) {
  const t = await getTranslations("Auth.login");
  const tCommon = await getTranslations("Auth.common");

  return (
    <main className="mx-auto min-w-0 max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <section className="mx-auto min-w-0 w-full max-w-md rounded-3xl border bg-card p-5 text-card-foreground sm:p-8">
        <h1 className="text-3xl font-semibold break-words">{t("title")}</h1>
        <p className="mt-2 text-base break-words text-muted-foreground">
          {t("subtitle")}
        </p>
        <div className="mt-6 min-w-0">
          <Suspense
            fallback={
              <PosOsLoader label={tCommon("loading")} fullScreen={false} />
            }
          >
            <LoginBody searchParams={searchParams} />
          </Suspense>
        </div>
      </section>
    </main>
  );
}
