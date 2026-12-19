/*
 * Shared operational status surface for the POS dashboard and settings. It
 * combines browser reachability, the backend health response, and the active
 * Socket.IO state. None of these signals grants access or replaces backend
 * authorization; they only explain whether the client can reach its services.
 */

"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { RefreshCw, Signal, SignalZero } from "lucide-react";
import { useHealthCheck } from "../hooks/use-health-check";
import { useRealtimeStatus } from "@/features/bills/realtime-status";
import { useMe } from "@/features/auth/hooks/use-me";
import { cn } from "@/lib/utils";

type HealthState = "checking" | "online" | "offline";

export function SystemStatusPanel({ compact = false }: { compact?: boolean }) {
  const t = useTranslations("SystemStatus");
  const locale = useLocale();
  const health = useHealthCheck();
  const realtimeStatus = useRealtimeStatus();
  const me = useMe();
  const [browserOnline, setBrowserOnline] = useState(() =>
    typeof navigator === "undefined" ? true : navigator.onLine,
  );

  useEffect(() => {
    const handleOnline = () => setBrowserOnline(true);
    const handleOffline = () => setBrowserOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const backendState: HealthState = health.isPending
    ? "checking"
    : browserOnline && health.isSuccess
      ? "online"
      : "offline";
  const systemOnline = backendState === "online" && browserOnline;
  const lastCheckedAt = Math.max(health.dataUpdatedAt, health.errorUpdatedAt);
  const checkedLabel = lastCheckedAt
    ? new Intl.DateTimeFormat(locale, {
        dateStyle: "short",
        timeStyle: "short",
      }).format(lastCheckedAt)
    : t("never");
  const realtimeLabel =
    realtimeStatus === "connected"
      ? t("realtimeConnected")
      : realtimeStatus === "connecting"
        ? t("realtimeConnecting")
        : realtimeStatus === "error"
          ? t("realtimeError")
          : t("realtimeDisconnected");
  const connectedUserName =
    typeof me.data?.userName === "string" ? me.data.userName : null;
  const activeBusinessName =
    typeof me.data?.businessName === "string" ? me.data.businessName : null;

  return (
    <section
      aria-labelledby={
        compact ? "compact-system-status-title" : "system-status-title"
      }
      data-system-status="true"
      className={cn(
        "rounded-3xl border bg-card/80 p-5 shadow-sm backdrop-blur",
        compact && "rounded-2xl p-4",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-primary">
            {t("eyebrow")}
          </p>
          <h2
            id={compact ? "compact-system-status-title" : "system-status-title"}
            className="mt-1 text-xl font-semibold"
          >
            {t("title")}
          </h2>
        </div>
        <span
          className={cn(
            "grid size-10 place-items-center rounded-2xl",
            systemOnline
              ? "bg-status-free/10 text-status-free"
              : "bg-status-error/10 text-status-error",
          )}
        >
          {systemOnline ? (
            <Signal aria-hidden="true" className="size-5" />
          ) : (
            <SignalZero aria-hidden="true" className="size-5" />
          )}
        </span>
      </div>

      <div
        aria-live="polite"
        data-testid="system-status-state"
        data-state={
          backendState === "online" && browserOnline ? "online" : "offline"
        }
        className={cn(
          "mt-5 flex items-center gap-3 rounded-2xl p-3",
          systemOnline ? "bg-accent/70" : "bg-status-error/10",
        )}
      >
        <span
          className={cn(
            "size-3 shrink-0 rounded-full",
            systemOnline ? "bg-status-free" : "bg-status-error",
          )}
        />
        <span className="text-base font-medium">
          {backendState === "checking"
            ? t("checking")
            : systemOnline
              ? t("ready")
              : t("unavailable")}
        </span>
      </div>

      {compact ? (
        <p className="mt-3 text-sm text-muted-foreground">
          {t("realtime")}: {realtimeLabel}
        </p>
      ) : (
        <>
          <dl className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-sm text-muted-foreground">
                {t("connectedUser")}
              </dt>
              <dd className="mt-1 font-medium">
                {connectedUserName ?? t("unknown")}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">{t("realtime")}</dt>
              <dd className="mt-1 font-medium">{realtimeLabel}</dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">
                {t("activeBusiness")}
              </dt>
              <dd
                className="mt-1 truncate font-medium"
                title={activeBusinessName ?? undefined}
              >
                {activeBusinessName ?? t("unknown")}
              </dd>
            </div>
            <div>
              <dt className="text-sm text-muted-foreground">
                {t("lastUpdated")}
              </dt>
              <dd className="mt-1 font-medium">{checkedLabel}</dd>
            </div>
          </dl>

          <button
            type="button"
            onClick={() => void health.refetch()}
            disabled={health.isFetching}
            className="touch-target mt-5 inline-flex items-center gap-2 rounded-xl border px-3 text-sm font-semibold transition-colors hover:bg-accent/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-wait disabled:opacity-60"
          >
            <RefreshCw
              aria-hidden="true"
              className={cn("size-4", health.isFetching && "animate-spin")}
            />
            {t("sync")}
          </button>
        </>
      )}

      <p className="sr-only">
        {t("browser", { status: browserOnline ? t("online") : t("offline") })}
      </p>
    </section>
  );
}
