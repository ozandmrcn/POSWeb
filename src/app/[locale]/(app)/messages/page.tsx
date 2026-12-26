/* Staff message route (Web PLAN 33). */
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { MessagesPageContent } from "@/features/messages/components/messages-page-content";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Messages");
  return { title: t("title") };
}

export default function MessagesPage() {
  return <MessagesPageContent />;
}
