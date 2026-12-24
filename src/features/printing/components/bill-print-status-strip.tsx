/*
 * Per-station print status strip for orders and bills (Phase 20.5, backend
 * 21.5 / 21.7 / 21.8). Shows the latest job per station (printed, waiting,
 * not printed), a reprint button for allowed roles, and an informational line
 * when auto-send to kitchen is enabled.
 */
"use client";

import { Printer, RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { useMe } from "@/features/auth/hooks/use-me";
import { mayUser } from "@/features/permissions/may-user";
import { cn } from "@/lib/utils";
import type { PrintJob } from "@/lib/api/types";
import {
  useListPrintJobs,
  usePrintSettings,
  useReprintJob,
} from "../hooks/printing-hooks";

function classifyStatus(
  status: PrintJob["status"],
): "printed" | "waiting" | "failed" {
  if (status === "PRINTED") return "printed";
  if (status === "QUEUED" || status === "DELIVERED") return "waiting";
  return "failed";
}

export function BillPrintStatusStrip({
  businessId,
  billId,
}: {
  businessId: string | null;
  billId: string | null;
}) {
  const t = useTranslations("OrderPrintStatus");
  const me = useMe({ enabled: Boolean(businessId) });
  const canManage = mayUser(me.data, "PRINTERS_MANAGE");
  const canReprintTicket = mayUser(me.data, "BILLS_SEND_KITCHEN");
  const canReprintReceipt = mayUser(me.data, "RECEIPTS_REPRINT");
  const [feedback, setFeedback] = useState<string | null>(null);

  const settingsQuery = usePrintSettings({
    businessId,
    enabled: Boolean(businessId) && canManage,
  });
  const jobsQuery = useListPrintJobs({
    businessId,
    billId: billId ?? undefined,
    limit: 50,
    enabled: Boolean(businessId && billId) && canManage,
  });
  const reprint = useReprintJob({ businessId });

  const latestByStation = useMemo(() => {
    const map = new Map<string, PrintJob>();
    for (const job of jobsQuery.data?.data ?? []) {
      const key = job.stationId ?? job.stationName;
      if (!map.has(key)) {
        map.set(key, job);
      }
    }
    return [...map.values()];
  }, [jobsQuery.data?.data]);

  const autoSend = settingsQuery.data?.autoSendToKitchen ?? false;

  if (!autoSend && latestByStation.length === 0) {
    return null;
  }

  return (
    <div
      data-print-status-strip="true"
      className="flex min-w-0 flex-wrap items-center gap-2 rounded-2xl border border-border/70 bg-card/80 px-3 py-2 text-sm"
    >
      {autoSend && (
        <span className="text-muted-foreground">{t("autoSendActive")}</span>
      )}
      {latestByStation.map((job) => {
        const bucket = classifyStatus(job.status);
        const allowReprint =
          job.kind === "KITCHEN_TICKET" ? canReprintTicket : canReprintReceipt;
        const toneClass =
          bucket === "printed"
            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
            : bucket === "waiting"
              ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
              : "border-destructive/40 bg-destructive/10 text-destructive";

        return (
          <span
            key={job.id}
            className={cn(
              "inline-flex min-w-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium",
              toneClass,
            )}
          >
            <Printer aria-hidden="true" className="size-3.5 shrink-0" />
            <span className="truncate">{job.stationName}</span>
            <span>· {t(`status.${bucket}`)}</span>
            {bucket === "failed" && allowReprint && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-xs"
                disabled={reprint.isPending}
                onClick={async () => {
                  setFeedback(null);
                  try {
                    await reprint.mutateAsync({ jobId: job.id });
                    setFeedback(t("reprintQueued"));
                  } catch {
                    setFeedback(t("reprintFailed"));
                  }
                }}
              >
                <RefreshCw aria-hidden="true" className="size-3" />
                {t("reprint")}
              </Button>
            )}
          </span>
        );
      })}
      {feedback && (
        <span role="status" className="text-xs text-muted-foreground">
          {feedback}
        </span>
      )}
    </div>
  );
}
