/*
 * "Transfer bill": moves everything on this table's bill into the open bill of
 * another table (`POST /v1/bills/{id}/merge`). It cannot be undone, so the
 * choice is followed by a confirmation that names both tables and the amount.
 */
"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { Bill } from "@/lib/api/types";
import { formatMoney } from "@/lib/money";

export function TransferBillForm({
  bill,
  tableName,
  targets,
  targetName,
  onSubmit,
  busy,
}: {
  bill: Bill;
  tableName: string;
  /** Open bills of other tables. */
  targets: Bill[];
  targetName: (bill: Bill) => string;
  onSubmit: (target: Bill) => void;
  busy: boolean;
}) {
  const t = useTranslations("TablesPage");
  const locale = useLocale();
  const [targetId, setTargetId] = useState("");
  const [confirming, setConfirming] = useState(false);
  // Looked up on every render: the target may be paid on another device.
  const target = targets.find((item) => item.id === targetId);

  if (confirming && target)
    return (
      <div className="space-y-3">
        <p className="text-base break-words">
          {t("transferConfirm", {
            from: tableName,
            to: targetName(target),
            amount: formatMoney(bill.totalKurus, bill.currency, locale),
          })}
        </p>
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button
            type="button"
            size="lg"
            variant="outline"
            disabled={busy}
            onClick={() => setConfirming(false)}
          >
            {t("transferChange")}
          </Button>
          <Button
            type="button"
            size="lg"
            disabled={busy}
            onClick={() => onSubmit(target)}
          >
            {busy ? t("transferring") : t("transferBill")}
          </Button>
        </div>
      </div>
    );

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">{t("transferBody")}</p>
      <label className="block">
        <span className="text-sm font-medium">{t("transferTarget")}</span>
        <select
          value={target ? targetId : ""}
          onChange={(event) => setTargetId(event.target.value)}
          className="mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <option value="">{t("chooseTable")}</option>
          {targets.map((item) => (
            <option key={item.id} value={item.id}>
              {`${targetName(item)} · ${formatMoney(item.totalKurus, item.currency, locale)}`}
            </option>
          ))}
        </select>
      </label>
      <div className="flex justify-end gap-2 pt-2">
        <Button
          type="button"
          size="lg"
          disabled={!target}
          onClick={() => setConfirming(true)}
        >
          {t("transferContinue")}
        </Button>
      </div>
    </div>
  );
}
