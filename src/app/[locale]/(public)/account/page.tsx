/* The optional customer account (Web PLAN 42.1). */
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { QueryProvider } from "@/components/providers/query-provider";
import { AccountPageContent } from "@/features/customer/account-page-content";

export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Account");
  return { title: t("title"), robots: { index: false } };
}

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { claim } = await searchParams;
  return (
    <QueryProvider>
      <AccountPageContent
        claimCode={typeof claim === "string" ? claim : undefined}
      />
    </QueryProvider>
  );
}
