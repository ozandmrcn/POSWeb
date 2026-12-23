/*
 * Fullscreen toggle (Web PLAN 16.12). An explicit user action expands the POS
 * to fill the entire screen through the browser Fullscreen API. Printing and
 * other side effects never happen automatically; the user triggers it here.
 * The control is hidden entirely when the Fullscreen API is unavailable (for
 * example iOS Safari outside a PWA) instead of showing a disabled button that
 * does nothing. The preference is device-local only: a browser cookie, never a
 * token, tenant id or business setting.
 */
"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Maximize2, Minimize2 } from "lucide-react";

function fullscreenSupported(): boolean {
  if (typeof document === "undefined") {
    return false;
  }
  const element = document.documentElement;
  return (
    !!document.fullscreenEnabled &&
    typeof element.requestFullscreen === "function" &&
    typeof document.exitFullscreen === "function"
  );
}

interface FullscreenToggleProps {
  active: boolean;
  onToggle: (next: boolean) => void;
  toggleLabel: string;
}

export function FullscreenToggle({
  active,
  onToggle,
  toggleLabel,
}: FullscreenToggleProps) {
  const t = useTranslations("LocalSettings");
  const supported = fullscreenSupported();
  const [isFullscreen, setIsFullscreen] = useState<boolean>(
    active && !!document.fullscreenElement,
  );

  useEffect(() => {
    function onFullscreenChange() {
      setIsFullscreen(!!document.fullscreenElement);
      if (!document.fullscreenElement) {
        // The user exited fullscreen with ESC or the platform gesture; keep
        // the persisted preference in sync with reality.
        onToggle(false);
      }
    }

    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", onFullscreenChange);
    };
  }, [onToggle]);

  const toggle = useCallback(() => {
    if (!supported) return;
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else {
      void document.documentElement.requestFullscreen().catch(() => {
        // Denied by the platform or the browser: keep the preference off so
        // the button keeps reflecting reality.
        onToggle(false);
      });
    }
  }, [supported, onToggle]);

  if (!supported) return null;

  return (
    <button
      type="button"
      aria-pressed={isFullscreen}
      aria-label={toggleLabel}
      onClick={toggle}
      className="flex min-h-32 items-start gap-4 rounded-3xl border bg-card p-5 text-left shadow-sm transition hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/15 text-primary">
        {isFullscreen ? (
          <Minimize2 aria-hidden="true" className="size-6" />
        ) : (
          <Maximize2 aria-hidden="true" className="size-6" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-3 text-lg font-semibold">
          <span>{t("fullscreenLabel")}</span>
          {isFullscreen && (
            <Check
              aria-hidden="true"
              className="size-5 shrink-0 text-primary"
            />
          )}
        </span>
        <span className="mt-2 block text-base text-muted-foreground">
          {t("fullscreenDescription")}
        </span>
      </span>
    </button>
  );
}
