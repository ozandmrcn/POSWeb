/*
 * The open area tab of the floor. It lives in the address (`?area=`) and every
 * route of the section carries it along, so leaving an order or a payment
 * returns to the same tab, also after a reload.
 */
"use client";

import { useCallback } from "react";
import { useSearchParams } from "next/navigation";

const AREA_PARAM = "area";

export function useFloorArea() {
  // Null outside an App Router page, whatever the type says.
  const params = useSearchParams() as URLSearchParams | null;
  const areaId = params?.get(AREA_PARAM) || null;
  /** `path` with the open tab; unchanged on "All" and on the default tab. */
  const withArea = useCallback(
    (path: string) =>
      areaId ? `${path}?${AREA_PARAM}=${encodeURIComponent(areaId)}` : path,
    [areaId],
  );
  return { areaId, withArea };
}

/**
 * Opens a tab without a navigation: nothing on the server depends on it, and
 * the next tap must not wait. Next.js keeps `useSearchParams` in step.
 */
export function openFloorArea(areaId: string | null): void {
  const url = new URL(window.location.href);
  if (areaId) url.searchParams.set(AREA_PARAM, areaId);
  else url.searchParams.delete(AREA_PARAM);
  window.history.replaceState(null, "", url);
}
