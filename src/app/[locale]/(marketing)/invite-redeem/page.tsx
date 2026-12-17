/*
 * Invite redemption page (Web PLAN 7.2).
 *
 * Server component under the marketing group (decision D1: noindex —
 * auth pages are not marketing content and must stay out of indexes and
 * the sitemap).
 */
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { QueryProvider } from "@/components/providers/query-provider";
import { InviteRedeemPageContent } from "@/features/staff/components/invite-redeem-page-content";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const t = await getTranslations("Auth.common");

  return {
    title: t("email"),
    robots: { index: false, follow: false },
    alternates: {
      canonical: `/${locale}/invite-redeem`,
      languages: {
        en: "/en/invite-redeem",
        tr: "/tr/invite-redeem",
        "x-default": "/en/invite-redeem",
      },
    },
  };
}

export default async function InviteRedeemPage() {
  const t = await getTranslations("InviteRedeem");

  return (
    <main className="mx-auto min-w-0 max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <section className="mx-auto min-w-0 w-full max-w-md rounded-3xl border bg-card p-5 text-card-foreground sm:p-8">
        <h1 className="text-3xl font-semibold break-words">{t("title")}</h1>
        <p className="mt-2 text-base break-words text-muted-foreground">
          {t("subtitle")}
        </p>
        <div className="mt-6 min-w-0">
          <QueryProvider>
            <InviteRedeemPageContent />
          </QueryProvider>
        </div>
      </section>
    </main>
  );
}
