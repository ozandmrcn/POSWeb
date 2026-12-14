import { useTranslations } from "next-intl";

export default function NotFound() {
  const t = useTranslations("NotFoundPage");
  return (
    <main className="mx-auto min-w-0 max-w-prose px-4 py-12">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <p className="mt-4 text-base text-muted-foreground">{t("body")}</p>
    </main>
  );
}
