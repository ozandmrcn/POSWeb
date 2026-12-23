/* Tabs of the Reports workspace: closed bills and the table activity log. */
"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

const TABS = [
  { key: "bills", href: "/reports" },
  { key: "tableActivity", href: "/reports/table-activity" },
] as const;

export function ReportsTabs({
  active,
}: {
  active: (typeof TABS)[number]["key"];
}) {
  const t = useTranslations("ReportsTabs");
  return (
    <nav
      aria-label={t("label")}
      className="mb-4 flex w-full rounded-2xl border bg-card p-1 shadow-sm sm:w-fit"
    >
      {TABS.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={tab.key === active ? "page" : undefined}
          className="grid min-h-11 flex-1 place-items-center rounded-xl px-4 text-center text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground sm:flex-none"
        >
          {t(tab.key)}
        </Link>
      ))}
    </nav>
  );
}
