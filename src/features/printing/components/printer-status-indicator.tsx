/*
 * Compact printer status indicator rendered next to the connection status
 * signals in the dashboard header (Phase 20.2, backend 21.3).
 *
 * - Hidden when the business has no stations.
 * - Green: all stations ready ("Printers connected").
 * - Amber: some stations ready ("Some stations have no printer").
 * - Grey: no station ready ("No printer connected").
 *
 * Tapping opens a menu listing each station, its printer status icon, the
 * paired PC name (if routed), and a link to `/printers`.
 */
"use client";

import { Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Link } from "@/i18n/navigation";
import { useMe } from "@/features/auth/hooks/use-me";
import { cn } from "@/lib/utils";
import { usePrinterStatus } from "../hooks/printing-hooks";

export type OverallPrinterState = "connected" | "partial" | "none";

export function deriveOverallPrinterState(
  stations: readonly { ready: boolean }[],
): OverallPrinterState {
  if (stations.length === 0) return "none";
  const readyCount = stations.filter((s) => s.ready).length;
  if (readyCount === stations.length) return "connected";
  if (readyCount > 0) return "partial";
  return "none";
}

export function PrinterStatusIndicator() {
  const t = useTranslations("PrinterStatus");
  const me = useMe();
  const rawBusinessId: unknown = me.data?.businessId;
  const businessId =
    typeof rawBusinessId === "string" && rawBusinessId.length > 0
      ? rawBusinessId
      : null;
  const status = usePrinterStatus({
    businessId,
    enabled: Boolean(businessId),
  });
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  const stations = status.data?.stations ?? [];
  const devices = status.data?.devices ?? [];

  if (!status.isSuccess || stations.length === 0) {
    return null;
  }

  const deviceById = new Map(devices.map((d) => [d.id, d]));
  const overall = deriveOverallPrinterState(stations);

  const label =
    overall === "connected"
      ? t("connected")
      : overall === "partial"
        ? t("partial")
        : t("none");

  const dotClass =
    overall === "connected"
      ? "bg-emerald-500"
      : overall === "partial"
        ? "bg-amber-500"
        : "bg-muted-foreground/60";

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-haspopup="menu"
        title={label}
        onClick={() => setOpen((prev) => !prev)}
        data-printer-status={overall}
        className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-border/70 bg-background/70 px-2.5 text-foreground shadow-sm transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <span
          aria-hidden="true"
          className={cn("size-2 shrink-0 rounded-full", dotClass)}
        />
        <Printer aria-hidden="true" className="size-4 shrink-0" />
      </button>

      {open && (
        <div
          role="menu"
          aria-label={t("menuTitle")}
          className="absolute right-0 z-50 mt-2 w-72 max-w-[calc(100vw-2rem)] min-w-0 rounded-2xl border bg-popover p-3 text-popover-foreground shadow-lg"
        >
          <p className="px-2 pb-2 text-sm font-semibold">{label}</p>
          <ul className="flex flex-col gap-1 border-t border-border/70 pt-2">
            {stations.map((station) => {
              const device = station.route
                ? deviceById.get(station.route.deviceId)
                : undefined;
              const stationTone = station.ready
                ? "text-emerald-600 dark:text-emerald-400"
                : station.route
                  ? "text-amber-600 dark:text-amber-400"
                  : "text-muted-foreground";
              const stationStateLabel = station.ready
                ? t("stationReady")
                : station.route
                  ? t("stationOffline")
                  : t("stationNone");

              return (
                <li
                  key={station.stationId}
                  className="flex min-w-0 items-start gap-2.5 rounded-xl px-2 py-2 text-sm"
                >
                  <Printer
                    aria-hidden="true"
                    className={cn("mt-0.5 size-4 shrink-0", stationTone)}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{station.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {device
                        ? `${device.name} · ${stationStateLabel}`
                        : stationStateLabel}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="mt-2 border-t border-border/70 pt-2">
            <Link
              href="/printers"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="touch-target flex w-full items-center justify-center rounded-xl bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {t("openPrinters")}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
