/*
 * "Separate tables": every table gets its own products back; what was added
 * while they were merged stays on one table the user picks. The amounts per
 * table are the backend's preview and are never calculated here.
 */
"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { PosOsLoader } from "@/components/layout/pos-os-loader";
import { Button } from "@/components/ui/button";
import { joinTableNames } from "@/features/bills/bill-display";
import { ApiError } from "@/lib/api/client";
import type { Bill, TableGroupRef } from "@/lib/api/types";
import { formatMoney } from "@/lib/money";
import { useGetUnlinkPreview } from "../hooks/use-get-unlink-preview";
import { useUnlinkTables } from "../hooks/use-unlink-tables";
import { tableActionErrorKey } from "../table-actions";

/** `details.tableIds` of `UNLINK_PAYMENT_EXCEEDS_BILL`. */
function refusedTableIds(error: unknown): string[] | null {
  if (
    !(error instanceof ApiError) ||
    error.code !== "UNLINK_PAYMENT_EXCEEDS_BILL"
  )
    return null;
  const ids = (error.details as { tableIds?: unknown } | undefined)?.tableIds;
  return Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : [];
}

export function UnlinkTablesForm({
  tableId,
  group,
  bill,
  tableNames,
  businessId,
  onDone,
}: {
  /** The table the action started on; it keeps the shared products first. */
  tableId: string;
  group: TableGroupRef;
  bill: Bill | null;
  tableNames: ReadonlyMap<string, string>;
  businessId: string | null;
  onDone: () => void;
}) {
  const t = useTranslations("TablesPage");
  const locale = useLocale();
  const [keepTableId, setKeepTableId] = useState(tableId);
  const [error, setError] = useState<unknown>(null);
  const unlink = useUnlinkTables({ businessId });
  const preview = useGetUnlinkPreview({
    businessId,
    groupId: group.id,
    groupVersion: group.version,
    billVersion: bill?.version ?? null,
    keepTableId,
    // Once unlinking starts or finishes, the group is being dissolved; do not
    // refetch its preview or flash a 404 error while invalidation settles.
    enabled: !unlink.isPending && !unlink.isSuccess,
  });

  const nameOf = (id: string) => tableNames.get(id) ?? t("unknownTable");
  const money = (kurus: number) =>
    formatMoney(kurus, bill?.currency ?? "TRY", locale);
  const messageOf = (failure: unknown) => {
    const key = tableActionErrorKey(failure, "separateError");
    return t(key === "writeDenied" ? "linkDenied" : key);
  };

  const refused =
    refusedTableIds(error) ??
    (preview.data && !preview.data.allowed
      ? preview.data.refusedTableIds
      : null);

  const submit = async () => {
    if (!preview.data) return;
    setError(null);
    try {
      await unlink.mutateAsync({
        groupId: group.id,
        keepTableId,
        version: preview.data.groupVersion,
      });
      onDone();
    } catch (failure) {
      setError(failure);
    }
  };

  return (
    <div className="grid gap-3">
      {bill && (
        <label className="block min-w-0">
          <span className="text-sm font-medium">{t("keepTable")}</span>
          <select
            value={keepTableId}
            disabled={unlink.isPending}
            onChange={(event) => {
              setError(null);
              setKeepTableId(event.target.value);
            }}
            className="mt-1 min-h-12 w-full min-w-0 rounded-2xl border bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {group.tableIds.map((id) => (
              <option key={id} value={id}>
                {nameOf(id)}
              </option>
            ))}
          </select>
          <span className="mt-1 block text-sm break-words text-muted-foreground">
            {t("keepTableBody", { table: nameOf(keepTableId) })}
          </span>
        </label>
      )}

      {refused ? (
        <Banner
          variant="warning"
          title={t("separateRefusedTitle")}
          description={t("separateRefusedBody", {
            tables: joinTableNames(refused, tableNames) ?? t("unknownTable"),
          })}
        />
      ) : (
        error !== null && <Banner variant="error" title={messageOf(error)} />
      )}

      {preview.isError && !unlink.isSuccess ? (
        <Banner variant="error" title={messageOf(preview.error)}>
          <Button
            type="button"
            variant="outline"
            onClick={() => void preview.refetch()}
          >
            {t("retry")}
          </Button>
        </Banner>
      ) : !preview.data ? (
        <PosOsLoader label={t("loadingPreview")} inline />
      ) : (
        <ul className="grid gap-2">
          {preview.data.tables.map((row) => {
            const free =
              row.outcome === "FREE" || row.outcome === "CLOSES_BILL";
            return (
              <li
                key={row.tableId}
                data-unlink-outcome={row.outcome}
                className="flex min-w-0 items-center justify-between gap-3 rounded-2xl border bg-background p-3"
              >
                <span className="min-w-0">
                  <span className="block text-base font-semibold break-words">
                    {nameOf(row.tableId)}
                  </span>
                  {row.paidTotalKurus > 0 && (
                    <span className="block text-sm text-muted-foreground tabular-nums">
                      {t("previewPaid", {
                        paid: money(row.paidTotalKurus),
                        remaining: money(row.remainingTotalKurus),
                      })}
                    </span>
                  )}
                </span>
                <span className="shrink-0 text-right text-base font-semibold tabular-nums">
                  {free ? t("becomesFree") : money(row.totalKurus)}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      <Button
        type="button"
        size="lg"
        className="w-full"
        disabled={
          !preview.data?.allowed || preview.isFetching || unlink.isPending
        }
        onClick={() => void submit()}
      >
        {unlink.isPending ? t("separating") : t("separateTables")}
      </Button>
    </div>
  );
}
