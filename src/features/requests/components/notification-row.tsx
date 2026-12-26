/*
 * One notification of the dashboard rail. Swiping it to the right works like
 * deleting in Gmail: the card follows the finger, a red bin appears where it
 * was, and past the threshold the card flies off and fades while its place
 * closes. A short swipe springs back. Keyboard users have a button instead.
 */
"use client";

import { capturePointer } from "@/lib/pointer";
import { useRef, useState, type PointerEvent } from "react";
import { Trash2, X } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** Travel that deletes on release. */
const DISMISS_DISTANCE = 96;
/** Travel before a press counts as a swipe and not as a tap or a scroll. */
const SWIPE_START = 8;
/** Slide out, then close the gap; matches the durations in the classes. */
const DISMISS_MS = 400;

export function NotificationRow({
  item,
  animated,
  dismissible,
  dismissLabel,
  onDismiss,
  onOpen,
}: {
  item: {
    id: string;
    title: string;
    body: string;
    href?: string;
    unread?: boolean;
  };
  onOpen?: (id: string) => void;
  /** A real notification slides in; the preview ones do not move. */
  animated: boolean;
  dismissible: boolean;
  dismissLabel: string;
  onDismiss: (id: string) => void;
}) {
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [isDismissing, setIsDismissing] = useState(false);
  const press = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);

  const dismiss = () => {
    setDragging(false);
    setIsDismissing(true);
    window.setTimeout(() => onDismiss(item.id), DISMISS_MS);
  };

  const start = (event: PointerEvent) => {
    swiped.current = false;
    if (!dismissible || isDismissing || event.button !== 0) return;
    press.current = { x: event.clientX, y: event.clientY };
  };

  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (!press.current) return;
    const dx = event.clientX - press.current.x;
    if (!swiped.current) {
      const dy = Math.abs(event.clientY - press.current.y);
      if (dy > SWIPE_START && dy > dx) press.current = null;
      if (dx < SWIPE_START || dx <= dy) return;
      swiped.current = true;
      setDragging(true);
      capturePointer(event.currentTarget, event.pointerId);
    }
    setOffset(Math.max(0, dx));
  };

  const end = (event: PointerEvent) => {
    if (!press.current) return;
    const distance = event.clientX - press.current.x;
    press.current = null;
    setDragging(false);
    if (swiped.current && distance > DISMISS_DISTANCE) dismiss();
    else setOffset(0);
  };

  const cancel = () => {
    press.current = null;
    setDragging(false);
    setOffset(0);
  };

  const armed = offset > DISMISS_DISTANCE;
  const content = (
    <>
      <span
        data-unread={item.unread || undefined}
        className={cn(
          "mt-1 size-2 shrink-0 rounded-full",
          item.unread ? "bg-primary" : "bg-transparent",
        )}
      />
      <span className="block min-w-0">
        <span
          className={cn(
            "block truncate text-sm",
            item.unread ? "font-semibold" : "font-normal",
          )}
        >
          {item.title}
        </span>
        <span className="mt-1 block text-xs text-muted-foreground">
          {item.body}
        </span>
      </span>
    </>
  );

  return (
    <div
      className={cn(
        "grid transition-[grid-template-rows,opacity] delay-200 duration-200 motion-reduce:transition-none",
        isDismissing
          ? "pointer-events-none grid-rows-[0fr] opacity-0"
          : "grid-rows-[1fr]",
        // Not on the moving card: a CSS animation would override its transform.
        animated && !isDismissing && "dashboard-notification-enter",
      )}
    >
      <div className="relative min-h-0 overflow-hidden rounded-2xl">
        {(offset > 0 || isDismissing) && (
          <div
            data-notification-bin
            aria-hidden="true"
            className="absolute inset-0 flex items-center rounded-2xl bg-destructive pl-4 text-white"
          >
            <Trash2
              className={cn(
                "size-5 transition-transform duration-150 motion-reduce:transition-none",
                armed && "scale-150",
              )}
            />
          </div>
        )}
        <div
          role="status"
          onClick={() => {
            if (item.unread) onOpen?.(item.id);
          }}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={cancel}
          // A swipe that ends on the link must not open it.
          onClickCapture={(event) => {
            if (!swiped.current) return;
            event.preventDefault();
            event.stopPropagation();
          }}
          style={{
            transform: isDismissing
              ? "translateX(100%)"
              : `translateX(${offset}px)`,
            opacity: isDismissing ? 0 : 1,
          }}
          // Opaque below the tint, so the red shows only where the card left.
          className={cn(
            "relative touch-pan-y rounded-2xl bg-card select-none",
            !dragging &&
              "transition-[opacity,transform] duration-200 ease-out motion-reduce:transition-none",
          )}
        >
          <div
            className={cn(
              "flex min-w-0 items-start gap-3 rounded-2xl p-3",
              item.unread ? "bg-primary/10" : "bg-secondary/70",
            )}
          >
            {item.href ? (
              <Link
                href={item.href}
                draggable={false}
                className="flex min-h-11 min-w-0 flex-1 items-start gap-3 rounded-xl focus-visible:outline-2 focus-visible:outline-ring"
              >
                {content}
              </Link>
            ) : (
              content
            )}
            {dismissible && (
              <button
                type="button"
                aria-label={dismissLabel}
                onClick={dismiss}
                className="sr-only ml-auto shrink-0 place-items-center rounded-xl focus-visible:not-sr-only focus-visible:grid focus-visible:size-11 focus-visible:outline-2 focus-visible:outline-ring"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
