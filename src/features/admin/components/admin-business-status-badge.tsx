/*
 * Admin business status badge (Web PLAN 9.2).
 *
 * Maps backend `AdminBusinessStatus` values and optional `closedAt`
 * timestamp to semantic status tokens and translated labels.
 */
"use client";

import { useTranslations } from "next-intl";
import type { AdminBusinessDto, AdminBusinessStatus } from "@/lib/api/types";
import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<AdminBusinessStatus, string> = {
  ACTIVE: "bg-status-free/15 text-status-free",
  PENDING_PAYMENT: "bg-status-occupied/15 text-status-occupied",
  PAST_DUE: "bg-status-occupied/15 text-status-occupied",
  CANCELLED: "bg-status-readonly/15 text-status-readonly",
  EXPIRED: "bg-status-error/15 text-status-error",
};

/**
 * Helper to extract an ISO date string from `AdminBusinessDto.closedAt`.
 * The OpenAPI schema emits `Record<string, never> | null` for `Date | null`,
 * while the wire JSON carries an ISO string or null.
 */
export function getClosedAtIso(closedAt: unknown): string | null {
  if (typeof closedAt === "string" && closedAt.length > 0) {
    return closedAt;
  }
  return null;
}

export function AdminBusinessStatusBadge({
  status,
  closedAt,
}: {
  status: AdminBusinessStatus;
  closedAt?: AdminBusinessDto["closedAt"];
}) {
  const t = useTranslations("AdminBusinesses");
  const isClosed = getClosedAtIso(closedAt ?? null) !== null;

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span
        className={cn(
          "inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm font-medium",
          STATUS_STYLES[status],
        )}
      >
        <span aria-hidden="true">●</span>
        {t(`status.${status}`)}
      </span>
      {isClosed && (
        <span className="inline-flex items-center rounded-md bg-status-error/15 px-2 py-1 text-sm font-medium text-status-error">
          {t("status.CLOSED")}
        </span>
      )}
    </span>
  );
}
