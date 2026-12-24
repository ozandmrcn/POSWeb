/*
 * Area tabs above the floor: one row that scrolls inside itself, so many areas
 * never widen the page. Tabs follow the ARIA pattern: one tab stop, arrow keys
 * move and open. The open tab has a check mark, not only a color.
 */
"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";
import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import type { FloorTab } from "../floor-areas";

export const areaTabId = (areaId: string | null) =>
  `area-tab-${areaId ?? "all"}`;

export function AreaTabs({
  tabs,
  selectedId,
  panelId,
  onSelect,
}: {
  tabs: readonly FloorTab[];
  selectedId: string | null;
  /** The element that holds the tables of the open tab. */
  panelId: string;
  onSelect: (areaId: string | null) => void;
}) {
  const t = useTranslations("TablesPage");
  const list = useRef<HTMLDivElement>(null);

  // Coming back to a tab far to the right must not hide which one is open.
  // Only the row scrolls; `scrollIntoView` would also move the page.
  useEffect(() => {
    const row = list.current;
    const tab = row?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (row && tab)
      row.scrollLeft = tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2;
  }, [selectedId]);

  const handleKeyDown = (event: KeyboardEvent) => {
    const index = tabs.findIndex((tab) => tab.id === selectedId);
    const next = {
      ArrowRight: (index + 1) % tabs.length,
      ArrowLeft: (index - 1 + tabs.length) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onSelect(tabs[next]!.id);
    list.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
  };

  return (
    <div
      ref={list}
      role="tablist"
      aria-label={t("areaTabs")}
      onKeyDown={handleKeyDown}
      // The padding keeps focus rings inside the scrolling box.
      className="relative -mx-1 mb-2 flex min-w-0 gap-2 overflow-x-auto overscroll-x-contain p-1"
    >
      {tabs.map((tab) => {
        const selected = tab.id === selectedId;
        const name = tab.name ?? t("allAreas");
        return (
          <button
            key={tab.id ?? "all"}
            type="button"
            role="tab"
            id={areaTabId(tab.id)}
            aria-selected={selected}
            aria-controls={panelId}
            aria-label={t("areaTab", { name, count: tab.count })}
            tabIndex={selected ? 0 : -1}
            onClick={() => onSelect(tab.id)}
            className={cn(
              "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-2xl border px-3.5 text-base font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-ring",
              selected
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-background text-foreground active:bg-muted [@media(hover:hover)]:hover:bg-muted",
            )}
          >
            {selected && (
              <Check aria-hidden="true" className="size-4 shrink-0" />
            )}
            <span className="max-w-44 truncate">{name}</span>
            <span className="text-sm font-medium tabular-nums opacity-80">
              {tab.count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
