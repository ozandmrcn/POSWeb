/*
 * Quick pay: one tap on a method takes the whole remaining amount. The select
 * decides what happens around it (keep open, close, print). With nothing left
 * to pay there is no method to choose, so it only closes the bill.
 */
"use client";

import { useState } from "react";
import { CircleCheck, Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import { ActionTile } from "@/components/action-tile";
import { Banner } from "@/components/banner";
import type { Bill } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { useSettleBill, type SettleBillResult } from "../hooks/use-settle-bill";
import type { PaymentMethod } from "../payment-draft";
import { settleErrorKey } from "../settle-error";
import { PaymentMethodTiles } from "./payment-method-tiles";

const MODES = {
  pay: { close: false, print: false },
  payClose: { close: true, print: false },
  payPrint: { close: false, print: true },
  payPrintClose: { close: true, print: true },
} as const;
type Mode = keyof typeof MODES;

export function QuickPayForm({
  bill,
  businessId,
  showPrint,
  onPaid,
}: {
  bill: Bill;
  businessId: string | null;
  showPrint: boolean;
  onPaid: (result: SettleBillResult) => void;
}) {
  const t = useTranslations("PaymentWorkspace");
  const settle = useSettleBill({ businessId });
  const [mode, setMode] = useState<Mode>("payClose");
  const [error, setError] = useState<string | null>(null);
  // Payments recorded before a later step failed; they must not repeat.
  const [recorded, setRecorded] = useState(false);
  const remaining = bill.remainingTotalKurus;

  /** Without a method only the steps of the mode run. */
  const settleBill = async (method: PaymentMethod | null, steps: Mode) => {
    if (settle.isPending) return;
    setError(null);
    try {
      onPaid(
        await settle.mutateAsync({
          bill,
          payments:
            recorded || !method || remaining <= 0
              ? []
              : [
                  {
                    // The same tap after a lost answer is the same request.
                    id: `quick:${method}:${remaining}`,
                    method,
                    amountKurus: remaining,
                    tenderedKurus: null,
                    units: {},
                  },
                ],
          ...MODES[steps],
          onRecorded: () => setRecorded(true),
        }),
      );
    } catch (failure) {
      setError(t(settleErrorKey(failure)));
    }
  };

  const status = (
    <p role="status" className="min-h-5 text-sm text-muted-foreground">
      {settle.isPending ? t("saving") : null}
    </p>
  );

  if (remaining <= 0)
    return (
      <div className="grid gap-3">
        {error && <Banner variant="error" title={error} />}
        <div className={cn("grid gap-2 sm:gap-3", showPrint && "grid-cols-2")}>
          <ActionTile
            icon={CircleCheck}
            label={t("closeTable")}
            primary
            disabled={settle.isPending}
            onClick={() => void settleBill(null, "payClose")}
          />
          {showPrint && (
            <ActionTile
              icon={Printer}
              label={t("printClose")}
              disabled={settle.isPending}
              onClick={() => void settleBill(null, "payPrintClose")}
            />
          )}
        </div>
        {status}
      </div>
    );

  return (
    <div className="grid gap-3">
      {error && <Banner variant="error" title={error} />}
      <label className="grid gap-1 text-sm font-medium">
        {t("actionType")}
        <select
          value={mode}
          disabled={settle.isPending}
          onChange={(event) => setMode(event.target.value as Mode)}
          className="min-h-12 w-full rounded-2xl border bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {(Object.keys(MODES) as Mode[])
            .filter((key) => showPrint || !MODES[key].print)
            .map((key) => (
              <option key={key} value={key}>
                {t(key)}
              </option>
            ))}
        </select>
      </label>
      <PaymentMethodTiles
        disabled={settle.isPending}
        onSelect={(method) => void settleBill(method, mode)}
      />
      {status}
    </div>
  );
}
