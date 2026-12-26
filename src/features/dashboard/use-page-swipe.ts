/*
 * Swiping between the pages of the dashboard launcher. The pages follow the
 * pointer; the page changes after a quick flick or a long enough slow pull, and
 * anything else springs back. Past the first and last page the pull resists.
 */
"use client";

import { capturePointer } from "@/lib/pointer";
import { useRef, useState, type MouseEvent, type PointerEvent } from "react";

/** Share of the page width that turns the page on a slow release. */
export const PAGE_TURN_SHARE = 0.2;
/** A flick turns the page: this much travel within this much time. */
const FLICK_DISTANCE = 30;
const FLICK_MS = 300;
/** A thumb moves in an arc: how much steeper than level still counts. */
const SLOPE = 1.5;
/** Travel before a press counts as a swipe and not as a tap or a scroll. */
const SWIPE_START = 8;

export function usePageSwipe({
  page,
  pageCount,
  onPageChange,
}: {
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
}) {
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const press = useRef<{ x: number; y: number; at: number } | null>(null);
  const swiped = useRef(false);

  const release = () => {
    press.current = null;
    setDragging(false);
    setOffset(0);
  };

  return {
    offset,
    dragging,
    handlers: {
      onPointerDown: (event: PointerEvent) => {
        swiped.current = false;
        if (pageCount < 2 || event.button !== 0) return;
        press.current = { x: event.clientX, y: event.clientY, at: Date.now() };
      },
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        if (!press.current) return;
        const dx = event.clientX - press.current.x;
        if (!swiped.current) {
          const dy = Math.abs(event.clientY - press.current.y);
          // A vertical start belongs to the page scroll.
          const reach = Math.abs(dx) * SLOPE;
          if (dy > SWIPE_START && dy > reach) press.current = null;
          if (Math.abs(dx) < SWIPE_START || dy > reach) return;
          swiped.current = true;
          setDragging(true);
          capturePointer(event.currentTarget, event.pointerId);
        }
        const atEnd =
          (dx > 0 && page === 0) || (dx < 0 && page === pageCount - 1);
        setOffset(atEnd ? dx * 0.25 : dx);
      },
      onPointerUp: (event: PointerEvent<HTMLElement>) => {
        if (!press.current) return;
        const dx = event.clientX - press.current.x;
        const width = event.currentTarget.clientWidth;
        const flicked =
          Math.abs(dx) >= FLICK_DISTANCE &&
          Date.now() - press.current.at <= FLICK_MS;
        release();
        const pulled = Math.abs(dx) >= width * PAGE_TURN_SHARE;
        if (!swiped.current || (!flicked && !pulled)) return;
        const next = page + (dx < 0 ? 1 : -1);
        if (next >= 0 && next < pageCount) onPageChange(next);
      },
      onPointerCancel: release,
      // The cards are links: a swipe that ends on one must not open it, and
      // the browser must not start dragging the link itself.
      onClickCapture: (event: MouseEvent) => {
        if (!swiped.current) return;
        event.preventDefault();
        event.stopPropagation();
      },
      onDragStart: (event: MouseEvent) => event.preventDefault(),
    },
  };
}
