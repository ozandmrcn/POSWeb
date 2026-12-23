/*
 * Counter that ticks every second from a server-provided duration.
 *
 * The backend owns the elapsed time; the client only adds the seconds that
 * passed since that value arrived (`asOf`). Subtracting `openedAt` from the
 * device clock instead would show a wrong time on a tablet with a wrong clock.
 * All counters share one interval, so a full floor costs one timer.
 */
"use client";

import { useState, useSyncExternalStore } from "react";
import { formatClock } from "@/lib/duration";

const listeners = new Set<() => void>();
let currentTime = 0;
let interval: ReturnType<typeof setInterval> | undefined;

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (interval === undefined) {
    currentTime = Date.now();
    interval = setInterval(() => {
      currentTime = Date.now();
      for (const notify of listeners) notify();
    }, 1000);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      clearInterval(interval);
      interval = undefined;
    }
  };
}

export function LiveDuration({
  seconds,
  asOf,
}: {
  seconds: number;
  /** Epoch ms when `seconds` arrived (the query's `dataUpdatedAt`). */
  asOf: number;
}) {
  const now = useSyncExternalStore(
    subscribe,
    () => currentTime,
    () => 0,
  );
  /*
   * Keep the first `asOf` of a value: a realtime update of another bill
   * refreshes the list's timestamp without refreshing this bill's duration,
   * and re-anchoring then would make the counter jump back.
   */
  const [anchor, setAnchor] = useState({ seconds, asOf });
  if (anchor.seconds !== seconds) setAnchor({ seconds, asOf });

  const passed = Math.max(0, Math.floor((now - anchor.asOf) / 1000));
  return (
    <span role="timer" className="tabular-nums">
      {formatClock(anchor.seconds + passed)}
    </span>
  );
}
