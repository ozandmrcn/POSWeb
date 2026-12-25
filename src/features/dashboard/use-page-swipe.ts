/*
 * Swiping between the pages of the dashboard launcher. The pages follow the
 * pointer, and the page only changes when it was pulled far enough; anything
 * shorter springs back. Past the first and last page the pull resists.
 */
"use client";

import { useRef, useState, type MouseEvent, type PointerEvent } from "react";

/** Share of the page width that turns the page on release. */
export const PAGE_TURN_SHARE = 0.4;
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
  const press = useRef<{ x: number; y: number } | null>(null);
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
        press.current = { x: event.clientX, y: event.clientY };
      },
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        if (!press.current) return;
        const dx = event.clientX - press.current.x;
        if (!swiped.current) {
          const dy = Math.abs(event.clientY - press.current.y);
          // A vertical start belongs to the page scroll.
          if (dy > SWIPE_START && dy > Math.abs(dx)) press.current = null;
          if (Math.abs(dx) < SWIPE_START || Math.abs(dx) <= dy) return;
          swiped.current = true;
          setDragging(true);
          event.currentTarget.setPointerCapture?.(event.pointerId);
        }
        const atEnd =
          (dx > 0 && page === 0) || (dx < 0 && page === pageCount - 1);
        setOffset(atEnd ? dx * 0.25 : dx);
      },
      onPointerUp: (event: PointerEvent<HTMLElement>) => {
        if (!press.current) return;
        const dx = event.clientX - press.current.x;
        const width = event.currentTarget.clientWidth;
        release();
        if (!swiped.current || Math.abs(dx) < width * PAGE_TURN_SHARE) return;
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
