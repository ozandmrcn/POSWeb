/*
 * Duration presentation helpers for server-provided bill/table snapshots.
 *
 * The backend owns `openDurationSeconds` and sends the authoritative value
 * (elapsed to now while OPEN, or to closed/cancelledAt otherwise). These
 * helpers only format that integer; they never recompute a duration from
 * `openedAt`/`closedAt` so a stale client clock cannot change service state.
 */

export interface DurationParts {
  hours: number;
  minutes: number;
  seconds: number;
}

/**
 * Splits a non-negative finite second count into whole hours, minutes and
 * seconds. Returns null for missing, non-numeric or negative values so the
 * caller can render a clean fallback instead of inventing a duration.
 */
export function splitDuration(
  seconds: number | null | undefined,
): DurationParts | null {
  if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds < 0) {
    return null;
  }
  const whole = Math.floor(seconds);
  return {
    hours: Math.floor(whole / 3600),
    minutes: Math.floor((whole % 3600) / 60),
    seconds: whole % 60,
  };
}

export type DurationTranslator = (
  key: "durationMinutes" | "durationHours" | "durationSeconds",
  values: Record<string, number>,
) => string;

/**
 * Formats a server-provided duration using the active locale's units.
 * Returns null when the server did not provide a usable value.
 */
export function formatDuration(
  seconds: number | null | undefined,
  translate: DurationTranslator,
): string | null {
  const parts = splitDuration(seconds);
  if (!parts) return null;
  if (parts.hours > 0) {
    return translate("durationHours", {
      hours: parts.hours,
      minutes: parts.minutes,
    });
  }
  if (parts.minutes > 0) {
    return translate("durationMinutes", { count: parts.minutes });
  }
  return translate("durationSeconds", { count: parts.seconds });
}

/** Formats elapsed seconds as a `HH:MM:SS` clock for live counters. */
export function formatClock(seconds: number): string {
  const {
    hours,
    minutes,
    seconds: rest,
  } = splitDuration(seconds) ?? {
    hours: 0,
    minutes: 0,
    seconds: 0,
  };
  return [hours, minutes, rest]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}
