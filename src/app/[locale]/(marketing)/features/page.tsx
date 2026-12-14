/*
 * Placeholder marketing page (item 1.2 stub). It exists so the marketing
 * shell navigation is fully usable before the real page lands in Phase 2;
 * that item replaces this file, keeping the route and shell unchanged.
 */
import { getTranslations } from "next-intl/server";
import { PlaceholderPage } from "@/components/placeholder-page";

export default async function FeaturesPage() {
  const t = await getTranslations("MarketingShell");
  const placeholder = await getTranslations("Placeholder");

  return (
    <PlaceholderPage
      title={t("nav.features")}
      description={placeholder("description")}
    />
  );
}
