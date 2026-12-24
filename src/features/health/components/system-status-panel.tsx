/*
 * Shared operational status surface for the POS dashboard and settings. It
 * combines browser reachability, the backend health response, and the active
 * Socket.IO state. None of these signals grants access or replaces backend
 * authorization; they only explain whether the client can reach its services.
 */

"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Radio, Server, Wifi } from "lucide-react";
import { useHealthCheck } from "../hooks/use-health-check";
import { useRealtimeStatus } from "@/features/bills/realtime-status";
import { useMe } from "@/features/auth/hooks/use-me";
import { cn } from "@/lib/utils";

type HealthState = "checking" | "online" | "offline";

export function SystemStatusPanel({
  compact = false,
  indicatorsOnly = false,
}: {
  compact?: boolean;
  indicatorsOnly?: boolean;
}) {
  const t = useTranslations("SystemStatus");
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
  const connectedUserName =
    typeof me.data?.userName === "string" ? me.data.userName : null;
  const activeBusinessName =
    typeof me.data?.businessName === "string" ? me.data.businessName : null;

  if (indicatorsOnly) {
    return (
      <div
        aria-label={t("title")}
        className="flex min-w-0 items-center justify-between gap-2 sm:justify-start sm:gap-8 lg:gap-4 xl:gap-6"
      >
        <StatusSignal
          icon={Wifi}
          label={t("internet")}
          active={browserOnline}
          statusLabel={browserOnline ? t("connected") : t("offline")}
          minimal
        />
        <StatusSignal
          icon={Server}
          label={t("server")}
          active={backendState === "online"}
          statusLabel={
            backendState === "online" ? t("ready") : t("unavailable")
          }
          minimal
        />
        <StatusSignal
          icon={Radio}
          label={t("realtime")}
          active={realtimeStatus === "connected"}
          statusLabel={
            realtimeStatus === "connected"
              ? t("realtimeConnected")
              : t("realtimeDisconnected")
          }
          minimal
        />
      </div>
    );
  }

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
        <span className="grid size-10 place-items-center rounded-2xl bg-status-free/10 text-status-free">
          <Radio aria-hidden="true" className="size-5" />
        </span>
      </div>

      <div
        aria-live="polite"
        data-testid="system-status-state"
        data-state={systemOnline ? "online" : "offline"}
        className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-3"
      >
        <StatusSignal
          icon={Wifi}
          label={t("internet")}
          active={browserOnline}
        />
        <StatusSignal
          icon={Server}
          label={t("server")}
          active={backendState === "online"}
        />
        <StatusSignal
          icon={Radio}
          label={t("realtime")}
          active={realtimeStatus === "connected"}
        />
      </div>

      <>
        <dl
          className={cn(
            "mt-5 grid grid-cols-1 gap-4",
            !compact && "sm:grid-cols-2",
          )}
        >
          <div>
            <dt className="text-sm text-muted-foreground">
              {t("connectedUser")}
            </dt>
            <dd className="mt-1 font-medium">
              {connectedUserName ?? t("unknown")}
            </dd>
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
        </dl>
      </>

      <p className="sr-only">
        {t("browser", { status: browserOnline ? t("online") : t("offline") })}
      </p>
    </section>
  );
}

function StatusSignal({
  icon: Icon,
  label,
  active,
  statusLabel,
  minimal = false,
}: {
  icon: typeof Wifi;
  label: string;
  active: boolean;
  statusLabel?: string;
  minimal?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 items-center gap-2",
        minimal && "flex-col items-start gap-0.5",
        !minimal && "rounded-2xl border bg-background/60 p-2",
      )}
    >
      <div className="flex items-center gap-1.5">
        {!minimal && (
          <span
            className={cn(
              "size-2 shrink-0 rounded-full",
              active ? "bg-status-free" : "bg-status-error",
            )}
          />
        )}
        <Icon
          aria-hidden="true"
          className={cn(
            "size-4 shrink-0",
            active ? "text-status-free" : "text-status-error",
          )}
        />
        <span className="truncate text-xs font-semibold">{label}</span>
      </div>
      {minimal && (
        <span
          className={cn(
            "pl-5 text-[0.7rem] font-medium",
            active ? "text-status-free" : "text-status-error",
          )}
        >
          {statusLabel}
        </span>
      )}
    </div>
  );
}
