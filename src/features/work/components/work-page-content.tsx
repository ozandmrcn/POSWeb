/*
 * Work hours. Everyone sees their own sessions and totals; with `SHIFTS_READ`
 * also who worked most in a date range and everyone's sessions. All sums come
 * from the server.
 */
"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Banner } from "@/components/banner";
import { Button } from "@/components/ui/button";
import { useMe } from "@/features/auth/hooks/use-me";
import { mayUser } from "@/features/permissions/may-user";
import { formatBusinessDate } from "@/lib/dates/business-date";
import { formatDuration, type DurationTranslator } from "@/lib/duration";
import { useSessionState } from "@/lib/session/use-session-state";
import { useWorkLog, useWorkTotals } from "../hooks/use-work-log";
import { useWorkStatus } from "../hooks/use-work-status";
import type { WorkLogEntry } from "../types";

const FIELD =
  "mt-1 min-h-12 w-full rounded-2xl border bg-background px-3 text-base";

export function WorkPageContent() {
  const t = useTranslations("Work");
  const locale = useLocale();
  const signedIn = useSessionState().status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const businessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;
  const owner = me.data?.userRole === "OWNER";
  const seesAll = mayUser(me.data, "SHIFTS_READ");
  const [to, setTo] = useState(() => formatBusinessDate());
  const [from, setFrom] = useState(
    () => `${formatBusinessDate().slice(0, 8)}01`,
  );
  const [member, setMember] = useState("");
  const range = from <= to;

  const { status } = useWorkStatus({ businessId, enabled: signedIn && !owner });
  const totals = useWorkTotals({
    businessId,
    enabled: seesAll && range,
    from,
    to,
  });
  const log = useWorkLog({
    own: !seesAll,
    businessId,
    enabled: signedIn && Boolean(me.data) && range,
    from,
    to,
    staffMemberId: member,
  });

  const duration = (seconds: number) =>
    formatDuration(seconds, ((key, values) =>
      t(key, values)) as DurationTranslator) ?? "—";
  const when = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  });
  const ranked = [...(totals.data?.data ?? [])].sort(
    (a, b) => b.totalSeconds - a.totalSeconds,
  );
  const span = (entry: WorkLogEntry) =>
    `${when.format(new Date(entry.startedAt))} – ${
      entry.endedAt ? when.format(new Date(entry.endedAt)) : t("stillWorking")
    }`;

  return (
    <main className="mx-auto flex w-full max-w-3xl min-w-0 flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
      <h1 className="text-3xl font-semibold sm:text-4xl">{t("pageTitle")}</h1>

      {status?.timeTrackingEnabled && (
        <dl className="grid grid-cols-3 gap-2">
          {(["today", "week", "month"] as const).map((period) => (
            <div key={period} className="rounded-2xl border bg-card p-3">
              <dt className="text-sm text-muted-foreground">{t(period)}</dt>
              <dd className="text-lg font-semibold tabular-nums">
                {duration(status.totals[`${period}Seconds`])}
              </dd>
            </div>
          ))}
        </dl>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block text-sm font-medium">
          {t("from")}
          <input
            type="date"
            value={from}
            onChange={(event) => setFrom(event.target.value)}
            className={FIELD}
          />
        </label>
        <label className="block text-sm font-medium">
          {t("to")}
          <input
            type="date"
            value={to}
            onChange={(event) => setTo(event.target.value)}
            className={FIELD}
          />
        </label>
      </div>
      {!range && <Banner variant="error" title={t("rangeError")} />}
      {(log.isError || totals.isError) && (
        <Banner variant="error" title={t("loadError")} />
      )}

      {seesAll && ranked.length > 0 && (
        <section className="rounded-3xl border bg-card p-4">
          <h2 className="text-xl font-semibold">{t("mostHours")}</h2>
          <ol className="mt-2 divide-y">
            {ranked.map((row) => (
              <li key={row.staffMemberId}>
                <button
                  type="button"
                  aria-pressed={member === row.staffMemberId}
                  onClick={() =>
                    setMember((current) =>
                      current === row.staffMemberId ? "" : row.staffMemberId,
                    )
                  }
                  className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl px-2 text-left aria-pressed:bg-primary/10 focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <span className="min-w-0 break-words">
                    {row.staffMemberName}
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums">
                    {duration(row.totalSeconds)}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="rounded-3xl border bg-card p-4">
        <h2 className="text-xl font-semibold">{t("sessions")}</h2>
        {log.data?.length === 0 && (
          <p className="mt-2 text-base text-muted-foreground">{t("empty")}</p>
        )}
        <ul className="mt-2 divide-y">
          {(log.data ?? []).map((entry) => (
            <li key={entry.id} className="py-2">
              {seesAll && (
                <p className="font-medium break-words">
                  {entry.staffMemberName}
                </p>
              )}
              <p className="text-base break-words">{span(entry)}</p>
              {entry.endReason && entry.endReason !== "SELF" && (
                <p className="text-sm text-muted-foreground">
                  {t(`endReason.${entry.endReason}`)}
                </p>
              )}
            </li>
          ))}
        </ul>
        {log.hasNextPage && (
          <Button
            type="button"
            variant="outline"
            className="mt-2 min-h-11"
            disabled={log.isFetchingNextPage}
            onClick={() => void log.fetchNextPage()}
          >
            {t("loadMore")}
          </Button>
        )}
      </section>
    </main>
  );
}
