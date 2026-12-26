/*
 * Open waiter calls: "I will take it", done, how long each stays open, and
 * muting a table for oneself. A second person taking a call is told so.
 */
"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import {
  useHandleWaiterCall,
  useMutedTables,
  useMuteTable,
  useWaiterCalls,
} from "@/features/customer-orders/hooks";
import { ApiError } from "@/lib/api/client";
import { createReplayGuard } from "@/lib/api/replay-guard";
import type { TableRequest } from "../types";

/** Whole minutes left; the server sends no event when a call expires. */
export function minutesLeft(expiresAt: string, now: number): number {
  return Math.max(0, Math.ceil((Date.parse(expiresAt) - now) / 60_000));
}

function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 10_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

export function WaiterCalls({
  businessId,
  tableNames,
}: {
  businessId: string | null;
  tableNames: ReadonlyMap<string, string>;
}) {
  const t = useTranslations("WaiterCalls");
  const calls = useWaiterCalls({ businessId });
  const muted = useMutedTables({ businessId });
  const mute = useMuteTable({ businessId });
  const handle = useHandleWaiterCall({ businessId });
  const [attempt] = useState(createReplayGuard);
  const now = useNow();

  const rows = (calls.data?.data ?? []).filter(
    (call) =>
      call.status === "ACCEPTED" ||
      (call.status === "PENDING" &&
        (!call.waiterCall?.expiresAt ||
          Date.parse(call.waiterCall.expiresAt) > now)),
  );

  const run = (call: TableRequest, action: "take" | "finish") =>
    void attempt(`${call.id}:${action}`, call.version, (idempotencyKey) =>
      handle.mutateAsync({ call, action, idempotencyKey }),
    ).catch(() => {});

  return (
    <section aria-label={t("title")} className="flex flex-col gap-3">
      {calls.isError && <Banner variant="error" title={t("loadError")} />}
      {handle.isError && (
        <Banner
          variant="error"
          title={t(
            handle.error instanceof ApiError &&
              handle.error.code === "TABLE_REQUEST_ALREADY_HANDLED"
              ? "alreadyTaken"
              : "error",
          )}
        />
      )}
      {calls.data && rows.length === 0 && (
        <p className="rounded-3xl border border-dashed p-6 text-center">
          {t("empty")}
        </p>
      )}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        {rows.map((call) => {
          const isMuted = Boolean(
            call.tableId && muted.data?.tableIds.includes(call.tableId),
          );
          return (
            <article
              key={call.id}
              className="flex min-w-0 flex-col gap-2 rounded-3xl border bg-card p-4 shadow-sm"
            >
              <h2 className="text-xl font-semibold break-words">
                {(call.tableId && tableNames.get(call.tableId)) ??
                  call.label ??
                  t("noTable")}
              </h2>
              <p className="text-base">
                {t(`reason.${call.waiterCall?.reason ?? "OTHER"}`)}
              </p>
              {call.note && <p className="break-words">{call.note}</p>}
              <p className="text-sm text-muted-foreground">
                {call.status === "ACCEPTED"
                  ? t("taken")
                  : call.waiterCall?.expiresAt
                    ? t("left", {
                        minutes: minutesLeft(call.waiterCall.expiresAt, now),
                      })
                    : t("waiting")}
              </p>
              <Button
                type="button"
                size="lg"
                className="min-h-12"
                disabled={handle.isPending}
                onClick={() =>
                  run(call, call.status === "PENDING" ? "take" : "finish")
                }
              >
                {call.status === "PENDING" ? t("take") : t("finish")}
              </Button>
              {call.tableId && (
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-11"
                  onClick={() =>
                    mute.mutate({ tableId: call.tableId!, muted: !isMuted })
                  }
                >
                  {isMuted ? t("unmute") : t("mute")}
                </Button>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
