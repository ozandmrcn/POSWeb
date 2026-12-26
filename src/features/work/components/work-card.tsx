/*
 * The work counter on the dashboard of a staff member, when the business
 * counts time: start, or time worked so far and end.
 */
"use client";

import { useTranslations } from "next-intl";
import { LiveDuration } from "@/components/live-duration";
import { useMe } from "@/features/auth/hooks/use-me";
import { Link } from "@/i18n/navigation";
import { useSessionState } from "@/lib/session/use-session-state";
import { useWorkLog } from "../hooks/use-work-log";
import { useWorkStatus } from "../hooks/use-work-status";
import { EndWorkButton, StartWorkButton } from "./work-buttons";

export function WorkCard() {
  const t = useTranslations("Work");
  const signedIn = useSessionState().status === "signed-in";
  const me = useMe({ enabled: signedIn });
  const businessId =
    typeof me.data?.businessId === "string" ? me.data.businessId : null;
  const staff = Boolean(me.data?.userRole) && me.data?.userRole !== "OWNER";
  const { status } = useWorkStatus({ businessId, enabled: signedIn && staff });
  const tracking = staff && status?.timeTrackingEnabled === true;
  // Only to explain a shift the server ended by itself.
  const log = useWorkLog({
    own: true,
    businessId,
    enabled: tracking && !status?.current,
  });
  if (!tracking || !businessId) return null;
  const current = status.current;

  return (
    <section
      aria-label={t("title")}
      className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-3xl border bg-card p-4 shadow-sm"
    >
      <div className="min-w-0">
        <p className="text-base font-semibold">
          {current ? t("working") : t("notWorking")}
        </p>
        {current ? (
          <p className="text-2xl font-bold">
            <LiveDuration
              key={current.id}
              seconds={0}
              asOf={Date.parse(current.startedAt)}
            />
          </p>
        ) : (
          log.data?.[0]?.endReason === "AUTO" && (
            <p className="text-sm text-muted-foreground">{t("autoEnded")}</p>
          )
        )}
        <Link
          href="/work"
          className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline underline-offset-4"
        >
          {t("myHours")}
        </Link>
      </div>
      {current ? (
        <EndWorkButton businessId={businessId} />
      ) : (
        <StartWorkButton businessId={businessId} />
      )}
    </section>
  );
}
