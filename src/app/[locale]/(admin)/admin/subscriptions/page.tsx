/*
 * Placeholder admin page (item 1.2 stub). It exists so the admin shell
 * navigation is fully usable before the real panel arrives in Phase 9;
 * that item replaces this file, keeping the route and shell intact.
 */
import { getTranslations } from "next-intl/server";
import { PlaceholderPage } from "@/components/placeholder-page";

export default async function AdminSubscriptionsPage() {
  const t = await getTranslations("AdminShell");
  const placeholder = await getTranslations("Placeholder");

  return (
    <PlaceholderPage
      title={t("nav.subscriptions")}
      description={placeholder("description")}
    />
  );
}
