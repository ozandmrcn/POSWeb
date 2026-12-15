/*
 * Legal draft page (PLAN items 2.4 and 2.6). The shared LegalDraftPage shell
 * carries the brand card; this route only supplies the localized strings.
 */
import { useTranslations } from "next-intl";
import { LegalDraftPage } from "@/components/legal-draft-page";

export default function PrivacyPage() {
  const t = useTranslations("Legal");
  return <LegalDraftPage title={t("title")} draft={t("draft")} />;
}
