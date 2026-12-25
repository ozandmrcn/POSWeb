/*
 * Dragging rows or tiles into a new order, the same way on every screen. Each
 * item carries `data-order-unit={key}` and a handle that starts the drag; the
 * arrow keys on that handle do the same for a keyboard.
 *
 * The drag listens on the window, not on the handle: reordering moves the
 * handle in the DOM, which drops pointer capture and would lose the release.
 */
"use client";

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";

/** Distance from the screen edge where a drag starts to scroll the list. */
const SCROLL_EDGE_TOP = 80;
/** The bottom edge is deeper: the dock and a Save bar cover it. */
const SCROLL_EDGE_BOTTOM = 160;
const SCROLL_STEP = 10;

/** The look of an item while its list can be reordered. */
export const reorderItemClassName = "rounded-2xl border-2 border-dashed";
export const draggedItemClassName = "border-solid ring-2 ring-primary";

export function useDragReorder({
  onMove,
  onDrop,
}: {
  /** The dragged item entered another item's place. */
  onMove: (from: string, to: string) => void;
  onDrop?: () => void;
}) {
  const [draggedKey, setDraggedKey] = useState<string | null>(null);
  const scroller = useRef<Element | null>(null);
  // The window listeners of a drag outlive renders; they call the newest ones.
  const handlers = useRef({ onMove, onDrop });
  useEffect(() => {
    handlers.current = { onMove, onDrop };
  });

  useEffect(() => {
    if (draggedKey === null) return;
    let pointerY: number | null = null;
    let lastTarget: string | null = null;
    let frame = 0;
    const move = (event: globalThis.PointerEvent) => {
      pointerY = event.clientY;
      const key =
        document
          .elementFromPoint(event.clientX, event.clientY)
          ?.closest<HTMLElement>("[data-order-unit]")?.dataset.orderUnit ??
        null;
      // Move once per item entered; items of different sizes would otherwise
      // swap back and forth under a still pointer.
      if (key === lastTarget) return;
      lastTarget = key;
      if (key && key !== draggedKey) handlers.current.onMove(draggedKey, key);
    };
    const end = () => {
      setDraggedKey(null);
      handlers.current.onDrop?.();
    };
    // The handle blocks touch scrolling, so a long list scrolls from here.
    const scroll = () => {
      if (pointerY !== null) {
        const step =
          pointerY < SCROLL_EDGE_TOP
            ? -SCROLL_STEP
            : pointerY > window.innerHeight - SCROLL_EDGE_BOTTOM
              ? SCROLL_STEP
              : 0;
        if (step) (scroller.current ?? window).scrollBy(0, step);
      }
      frame = requestAnimationFrame(scroll);
    };
    frame = requestAnimationFrame(scroll);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
    };
  }, [draggedKey]);

  const handleProps = (key: string, onStep: (offset: -1 | 1) => void) => ({
    onPointerDown: (event: PointerEvent) => {
      if (event.button !== 0) return;
      event.preventDefault();
      // The app scrolls inside the shell's workspace, not the window.
      scroller.current = event.currentTarget.closest("#main-content");
      setDraggedKey(key);
    },
    onKeyDown: (event: KeyboardEvent) => {
      const offset =
        event.key === "ArrowUp" || event.key === "ArrowLeft"
          ? -1
          : event.key === "ArrowDown" || event.key === "ArrowRight"
            ? 1
            : null;
      if (offset === null) return;
      event.preventDefault();
      onStep(offset);
    },
  });

  return { draggedKey, handleProps };
}

function moved(ids: readonly string[], from: string, to: string) {
  const next = [...ids];
  const fromIndex = next.indexOf(from);
  const toIndex = next.indexOf(to);
  if (fromIndex < 0 || toIndex < 0) return next;
  next.splice(fromIndex, 1);
  next.splice(toIndex, 0, from);
  return next;
}

/*
 * A list the server orders: it follows the finger while dragging and is saved
 * once, on release. The draft stays until the save has answered.
 */
export function useSortableIds(
  ids: readonly string[],
  commit: (next: string[]) => Promise<void>,
) {
  const [draft, setDraft] = useState<string[] | null>(null);
  const latest = useRef<string[] | null>(null);
  const show = (next: string[] | null) => {
    latest.current = next;
    setDraft(next);
  };
  const save = async (next: string[]) => {
    show(next);
    if (next.some((id, index) => id !== ids[index])) await commit(next);
    show(null);
  };
  const drag = useDragReorder({
    onMove: (from, to) => show(moved(latest.current ?? ids, from, to)),
    onDrop: () => {
      if (latest.current) void save(latest.current);
    },
  });

  return {
    order: draft ?? ids,
    draggedKey: drag.draggedKey,
    handleProps: (id: string) =>
      drag.handleProps(id, (offset) => {
        const target = ids[ids.indexOf(id) + offset];
        if (target) void save(moved(ids, id, target));
      }),
  };
}
