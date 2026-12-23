/*
 * Quick pay: one tap on a method takes the whole remaining amount. The select
 * decides what happens around it (keep open, close, print).
 */
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import type { Bill } from "@/lib/api/types";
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

  const pay = async (method: PaymentMethod) => {
    if (settle.isPending) return;
    setError(null);
    try {
      onPaid(
        await settle.mutateAsync({
          bill,
          payments:
            recorded || remaining <= 0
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
          ...MODES[mode],
          onRecorded: () => setRecorded(true),
        }),
      );
    } catch (failure) {
      setError(t(settleErrorKey(failure)));
    }
  };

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
        onSelect={(method) => void pay(method)}
      />
      <p role="status" className="min-h-5 text-sm text-muted-foreground">
        {settle.isPending ? t("saving") : null}
      </p>
    </div>
  );
}
