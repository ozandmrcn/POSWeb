/*
 * Placeholder app page (item 1.2 stub). It exists so the app shell
 * navigation is fully usable before the real screen lands in its phase
 * item; that item replaces this file, keeping the route and shell intact.
 */
import { getTranslations } from "next-intl/server";
import { PlaceholderPage } from "@/components/placeholder-page";

export const instant = false;

export default async function ReportsPage() {
  const t = await getTranslations("AppShell");
  const placeholder = await getTranslations("Placeholder");

  return (
    <PlaceholderPage
      title={t("nav.reports")}
      description={placeholder("description")}
    />
  );
}
