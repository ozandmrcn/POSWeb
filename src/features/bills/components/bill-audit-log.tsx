/*
 * Bill audit log timeline (Web PLAN 16.3).
 *
 * Renders the append-only `GET /v1/bills/{billId}/logs` page inside the
 * bill detail workspace. It is cursor-paginated ("Load more") and never
 * reconstructs server state: action labels and timestamps come straight
 * from the backend response. The caller gates which roles see it; this
 * component still handles a backend `403` gracefully so an outdated
 * client-side role guess never breaks the screen.
 */
"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/client";
import type { BillAuditLog } from "@/lib/api/types";
import { useListBillLogs } from "../hooks/use-list-bill-logs";

const LOG_PAGE_LIMIT = 50;

type AuditLogMessageKey =
  | "billOpened"
  | "itemAdded"
  | "itemRemoved"
  | "itemsBulkRemoved"
  | "billSent"
  | "discountApplied"
  | "discountRemoved"
  | "paymentRecorded"
  | "paymentVoided"
  | "billMoved"
  | "billsMerged"
  | "billClosed"
  | "billCancelled";

function actionLabel(
  action: BillAuditLog["action"],
  translate: (key: AuditLogMessageKey) => string,
): string {
  const labels: Record<BillAuditLog["action"], AuditLogMessageKey> = {
    BILL_OPENED: "billOpened",
    ITEM_ADDED: "itemAdded",
    ITEM_REMOVED: "itemRemoved",
    ITEMS_BULK_REMOVED: "itemsBulkRemoved",
    BILL_SENT: "billSent",
    DISCOUNT_APPLIED: "discountApplied",
    DISCOUNT_REMOVED: "discountRemoved",
    PAYMENT_RECORDED: "paymentRecorded",
    PAYMENT_VOIDED: "paymentVoided",
    BILL_MOVED: "billMoved",
    BILL_MERGED: "billsMerged",
    BILL_CLOSED: "billClosed",
    BILL_CANCELLED: "billCancelled",
  };
  return translate(labels[action]);
}

function actorName(entry: BillAuditLog, unknownActor: string): string {
  const raw = entry.actorUserName as unknown;
  const name =
    typeof raw === "string" && raw.trim().length > 0 ? raw.trim() : null;
  return name ?? unknownActor;
}

function isForbiddenError(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.status === 403 || error.code === "FORBIDDEN")
  );
}

interface BillAuditLogProps {
  businessId: string | null;
  billId: string;
}

export function BillAuditLog({ businessId, billId }: BillAuditLogProps) {
  const t = useTranslations("BillsPage");
  const locale = useLocale();
  const unknownActor = t("auditLogUnknownActor");
  const [logCursor, setLogCursor] = useState<string | undefined>(undefined);
  const [loadedLogs, setLoadedLogs] = useState<BillAuditLog[]>([]);

  const logs = useListBillLogs({
    businessId,
    billId,
    cursor: logCursor,
    limit: LOG_PAGE_LIMIT,
  });

  useEffect(() => {
    if (!logs.data) return;
    // Cursor pages arrive from the server; this state keeps already loaded
    // entries visible while the next page loads.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoadedLogs((current) => {
      if (!logCursor) {
        const samePage =
          current.length === logs.data.data.length &&
          current.every(
            (entry, index) => entry.id === logs.data?.data[index]?.id,
          );
        return samePage ? current : logs.data.data;
      }
      const known = new Set(current.map((entry) => entry.id));
      const newEntries = logs.data.data.filter((entry) => !known.has(entry.id));
      return newEntries.length === 0 ? current : [...current, ...newEntries];
    });
  }, [logCursor, logs.data]);

  const isInitialLoading = logs.isLoading && loadedLogs.length === 0;
  const isLoadingMore = logs.isFetching && loadedLogs.length > 0;
  const nextCursor = logs.data?.meta.nextCursor ?? null;
  const hasMore = Boolean(logs.data?.meta.hasMore && nextCursor);

  const logEntries = loadedLogs;

  if (isInitialLoading) {
    return (
      <section className="rounded-3xl border bg-card p-4 shadow-sm sm:p-5">
        <PosOsLoader label={t("auditLogLoading")} fullScreen={false} />{" "}
      </section>
    );
  }

  if (logs.isError) {
    return (
      <section className="rounded-3xl border bg-card p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">
              {t("auditLogEyebrow")}
            </p>
            <h2 className="mt-2 text-xl font-semibold">{t("auditLogTitle")}</h2>
          </div>
        </div>
        <Banner
          variant="error"
          title={
            isForbiddenError(logs.error)
              ? t("auditLogAccessDenied")
              : t("auditLogError")
          }
          description={t("auditLogErrorBody")}
        >
          {isForbiddenError(logs.error) ? null : (
            <Button type="button" onClick={() => void logs.refetch()} size="sm">
              {t("auditLogRetry")}
            </Button>
          )}
        </Banner>
      </section>
    );
  }

  return (
    <section className="rounded-3xl border bg-card p-4 shadow-sm sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">
            {t("auditLogEyebrow")}
          </p>
          <h2 className="mt-2 text-xl font-semibold">{t("auditLogTitle")}</h2>
          <p className="mt-1 max-w-prose text-sm text-muted-foreground">
            {t("auditLogBody")}
          </p>
        </div>
      </div>
      {logEntries.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed p-8 text-center text-base text-muted-foreground">
          {t("auditLogEmpty")}
        </div>
      ) : (
        <>
          <div className="mt-4 space-y-2">
            {logEntries.map((entry) => (
              <div
                key={entry.id}
                className="min-w-0 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    {actionLabel(entry.action, (key) =>
                      t(`auditLogAction.${key}`),
                    )}
                  </p>
                  <p className="mt-0.5 text-sm text-muted-foreground truncate">
                    {actorName(entry, unknownActor)}
                  </p>
                </div>
                <time
                  className="shrink-0 text-sm text-muted-foreground text-right sm:text-left"
                  dateTime={entry.createdAt}
                >
                  {new Date(entry.createdAt).toLocaleString(locale)}
                </time>
              </div>
            ))}
          </div>
          {hasMore && (
            <div className="mt-4">
              <Button
                type="button"
                disabled={isLoadingMore}
                onClick={() => void setLogCursor(nextCursor ?? undefined)}
                className="w-full sm:w-auto"
              >
                {isLoadingMore
                  ? t("auditLogLoadingMore")
                  : t("auditLogLoadMore")}
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
