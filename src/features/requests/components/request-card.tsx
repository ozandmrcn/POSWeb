/*
 * One request of the queue: who asked, what for, and the actions this user may
 * take. A refusal is shown on the card it belongs to, which stays as it was.
 */
"use client";

import { useTranslations } from "next-intl";
import { Check, X } from "lucide-react";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";
import {
  refundDueKurus,
  type TableRequest,
  type TableRequestStatus,
} from "../types";

const STATUS_CLASS: Partial<Record<TableRequestStatus, string>> = {
  PENDING: "bg-primary/15 text-primary",
  ACCEPTED: "bg-accent text-accent-foreground",
  COMPLETED: "bg-secondary text-secondary-foreground",
};

export function RequestCard({
  request,
  tableName,
  locale,
  currency,
  canHandle,
  canCancel,
  busy,
  error,
  onAccept,
  onReject,
  onComplete,
  onCancel,
}: {
  request: TableRequest;
  /** Null for a take-away or counter order. */
  tableName: string | null;
  locale: string;
  currency: string;
  canHandle: boolean;
  canCancel: boolean;
  busy: boolean;
  error: string | null;
  onAccept: () => void;
  onReject: () => void;
  onComplete: () => void;
  onCancel: () => void;
}) {
  const t = useTranslations("RequestsPage");
  const open = request.status === "PENDING" || request.status === "ACCEPTED";
  const refundDue = refundDueKurus(request);
  const where = request.tableId
    ? t("tableValue", { table: tableName ?? t("unknownTable") })
    : [
        t(request.billType === "COUNTER" ? "counter" : "takeaway"),
        request.label,
      ]
        .filter(Boolean)
        .join(" · ");

  return (
    <article className="flex min-w-0 flex-col gap-3 rounded-3xl border bg-card p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm break-words text-muted-foreground">{where}</p>
          <h2 className="mt-1 text-lg font-semibold">
            {request.type === "SERVICE" ? t("service") : t("addItems")}
            {typeof request.orderNumber === "number" &&
              ` · #${request.orderNumber}`}
          </h2>
        </div>
        <span
          className={`shrink-0 rounded-full px-3 py-1 text-sm font-semibold ${STATUS_CLASS[request.status] ?? "bg-muted text-muted-foreground"}`}
        >
          {t(`status.${request.status}`)}
        </span>
      </div>

      {request.source && request.source !== "STAFF" && (
        <p className="self-start rounded-full border px-3 py-1 text-sm font-medium">
          {t(`source.${request.source}`)}
        </p>
      )}

      {request.items && request.items.length > 0 && (
        <ul className="space-y-1">
          {request.items.map((item, index) => (
            <li key={`${item.productId ?? item.barcode}-${index}`}>
              <div className="flex justify-between gap-3 text-base">
                <span className="min-w-0 break-words">
                  {item.quantity}× {item.productName ?? t("unknownProduct")}
                </span>
                {typeof item.unitPriceKurus === "number" && (
                  <span className="shrink-0 text-muted-foreground tabular-nums">
                    {formatMoney(item.unitPriceKurus, currency, locale)}
                  </span>
                )}
              </div>
              {item.note && (
                <p className="text-sm break-words text-muted-foreground">
                  {item.note}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}

      {request.note && <p className="text-base break-words">{request.note}</p>}

      {(request.onlinePaidKurus ?? 0) > 0 && (
        <p className="text-base font-medium">
          {t("paidOnline", {
            amount: formatMoney(request.onlinePaidKurus ?? 0, currency, locale),
          })}
        </p>
      )}
      {refundDue > 0 && (
        <Banner
          variant="warning"
          title={t("refundDue", {
            amount: formatMoney(refundDue, currency, locale),
          })}
        />
      )}

      <p className="text-sm text-muted-foreground">
        {new Intl.DateTimeFormat(locale, {
          dateStyle: "short",
          timeStyle: "short",
        }).format(new Date(request.createdAt))}
      </p>
      {request.rejectionReason && (
        <p className="text-sm break-words text-destructive">
          {request.rejectionReason}
        </p>
      )}
      {error && <Banner variant="error" title={error} />}

      {open && (canHandle || canCancel) && (
        <div className="flex flex-wrap gap-2">
          {canHandle && request.status === "PENDING" && (
            <>
              <Button
                type="button"
                size="lg"
                disabled={busy}
                onClick={onAccept}
              >
                <Check aria-hidden="true" className="size-4" />
                {t("accept")}
              </Button>
              <Button
                type="button"
                size="lg"
                variant="outline"
                disabled={busy}
                onClick={onReject}
              >
                <X aria-hidden="true" className="size-4" />
                {t("reject")}
              </Button>
            </>
          )}
          {canHandle && request.status === "ACCEPTED" && (
            <Button
              type="button"
              size="lg"
              disabled={busy}
              onClick={onComplete}
            >
              <Check aria-hidden="true" className="size-4" />
              {t("complete")}
            </Button>
          )}
          {canCancel && (
            <Button
              type="button"
              size="lg"
              variant="outline"
              disabled={busy}
              onClick={onCancel}
            >
              <X aria-hidden="true" className="size-4" />
              {t("cancelRequest")}
            </Button>
          )}
        </div>
      )}
    </article>
  );
}
