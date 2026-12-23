/*
 * Shared service snapshot for table cards' open bills and the bill detail
 * workspace (Web PLAN 16.2). Every value comes from the server's `BillDto`;
 * missing fields render a neutral fallback instead of being derived from
 * client time or guessed actor data.
 */
"use client";

import { Clock } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { Bill } from "@/lib/api/types";
import { formatDuration } from "@/lib/duration";

type SnapshotBill = Pick<
  Bill,
  | "openedAt"
  | "openDurationSeconds"
  | "openedByUserName"
  | "closedAt"
  | "closedByUserName"
  | "status"
>;

function optionalString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

function formatTimestamp(value: unknown, locale: string): string | null {
  if (typeof value !== "string" || value.length === 0) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleString(locale);
}

export function ServiceSnapshot({ bill }: { bill: SnapshotBill }) {
  const t = useTranslations("ServiceSnapshot");
  const locale = useLocale();
  const duration = formatDuration(bill.openDurationSeconds, (key, values) =>
    t(key, values),
  );
  const isClosed = bill.status === "CLOSED" || bill.status === "CANCELLED";
  const closedAt = formatTimestamp(bill.closedAt, locale);
  const closedBy = optionalString(bill.closedByUserName);

  return (
    <section
      aria-label={t("title")}
      className="rounded-2xl border bg-background p-3 sm:p-4"
    >
      <div className="flex items-center gap-2">
        <Clock aria-hidden="true" className="size-4 text-primary" />
        <h3 className="text-sm font-semibold">{t("title")}</h3>
      </div>
      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <div className="min-w-0">
          <dt className="text-muted-foreground">{t("openedAt")}</dt>
          <dd className="mt-0.5 truncate font-medium">
            {formatTimestamp(bill.openedAt, locale) ?? t("unknown")}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-muted-foreground">{t("openDuration")}</dt>
          <dd className="mt-0.5 truncate font-medium">
            {duration ?? t("unknown")}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-muted-foreground">{t("openedBy")}</dt>
          <dd className="mt-0.5 truncate font-medium">
            {optionalString(bill.openedByUserName) ?? t("unknown")}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-muted-foreground">{t("closedAt")}</dt>
          <dd className="mt-0.5 truncate font-medium">
            {closedAt ?? (isClosed ? t("unknown") : t("stillOpen"))}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-muted-foreground">{t("closedBy")}</dt>
          <dd className="mt-0.5 truncate font-medium">
            {closedBy ?? (isClosed ? t("unknown") : t("stillOpen"))}
          </dd>
        </div>
      </dl>
    </section>
  );
}
