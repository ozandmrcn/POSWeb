/*
 * Shared collapsible category accordion for permission editing.
 *
 * Groups backend `PermissionCatalogItem` entries under translated category
 * headings (`Permissions.groups.*`) with translated human labels
 * (`Permissions.keys.*`), active counts, quick select/clear controls, and
 * >= 44px touch targets. Falls back to the backend description for any future
 * key that has not been translated yet.
 */
"use client";

import { Check, ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import type { PermissionCatalogItem, PermissionKey } from "@/lib/api/types";

export type PermissionGroupKey =
  | "tables"
  | "catalog"
  | "stock"
  | "qrMenus"
  | "bills"
  | "receipts"
  | "fiscal"
  | "requests"
  | "reports"
  | "printers"
  | "staff"
  | "other";

const GROUP_ORDER: readonly PermissionGroupKey[] = [
  "tables",
  "catalog",
  "stock",
  "qrMenus",
  "bills",
  "receipts",
  "fiscal",
  "requests",
  "reports",
  "printers",
  "staff",
  "other",
];

export function groupKeyForPermission(key: PermissionKey): PermissionGroupKey {
  if (
    key.startsWith("TABLES_") ||
    key.startsWith("TABLE_AREAS_") ||
    key === "TABLE_ACTIVITY_READ"
  ) {
    return "tables";
  }
  if (key.startsWith("CATALOG_")) return "catalog";
  if (key.startsWith("STOCK_")) return "stock";
  if (key.startsWith("QR_MENUS_")) return "qrMenus";
  if (key.startsWith("BILLS_") || key.startsWith("ORDERS_")) return "bills";
  if (key.startsWith("RECEIPTS_")) return "receipts";
  if (key.startsWith("FISCAL_") || key.startsWith("INVOICES_")) return "fiscal";
  if (key.startsWith("TABLE_REQUESTS_")) return "requests";
  if (key.startsWith("REPORTS_")) return "reports";
  if (key.startsWith("PRINTERS_")) return "printers";
  if (
    key === "STAFF_PHONES_READ" ||
    key === "NOTIFICATIONS_SEND" ||
    key === "SHIFTS_READ"
  ) {
    return "staff";
  }
  return "other";
}

interface PermissionGroupAccordionProps {
  items: PermissionCatalogItem[];
  selected: readonly PermissionKey[];
  onToggle: (key: PermissionKey) => void;
  onSetMany: (keys: readonly PermissionKey[], enabled: boolean) => void;
  disabled?: boolean;
  searchQuery?: string;
  defaultOpenFirst?: boolean;
}

export function PermissionGroupAccordion({
  items,
  selected,
  onToggle,
  onSetMany,
  disabled = false,
  searchQuery = "",
  defaultOpenFirst = false,
}: PermissionGroupAccordionProps) {
  const t = useTranslations("Permissions");
  const normalizedQuery = searchQuery.trim().toLocaleLowerCase();

  const labelForKey = (item: PermissionCatalogItem): string =>
    t.has(`keys.${item.key}`) ? t(`keys.${item.key}`) : item.description;

  const grouped = useMemo(() => {
    const map = new Map<PermissionGroupKey, PermissionCatalogItem[]>();
    for (const item of items) {
      const label = labelForKey(item).toLocaleLowerCase();
      const groupKey = groupKeyForPermission(item.key);
      const groupLabel = t(`groups.${groupKey}`).toLocaleLowerCase();
      if (
        normalizedQuery &&
        !label.includes(normalizedQuery) &&
        !groupLabel.includes(normalizedQuery) &&
        !item.key.toLocaleLowerCase().includes(normalizedQuery)
      ) {
        continue;
      }
      const bucket = map.get(groupKey) ?? [];
      bucket.push(item);
      map.set(groupKey, bucket);
    }
    return GROUP_ORDER.filter((groupKey) => map.has(groupKey)).map(
      (groupKey) => [groupKey, map.get(groupKey)!] as const,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `t` is stable per locale
  }, [items, normalizedQuery]);

  const [openGroups, setOpenGroups] = useState<
    Partial<Record<PermissionGroupKey, boolean>>
  >(() =>
    defaultOpenFirst && grouped.length > 0 ? { [grouped[0][0]]: true } : {},
  );

  const toggleGroup = (groupKey: PermissionGroupKey) => {
    setOpenGroups((prev) => ({ ...prev, [groupKey]: !prev[groupKey] }));
  };

  if (grouped.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed bg-muted/30 p-6 text-center text-sm text-muted-foreground">
        {t("noSearchResults")}
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {grouped.map(([groupKey, groupItems]) => {
        const keys = groupItems.map((i) => i.key);
        const activeCount = groupItems.filter((i) =>
          selected.includes(i.key),
        ).length;
        const allSelected = activeCount === groupItems.length;
        const isOpen =
          Boolean(normalizedQuery) || Boolean(openGroups[groupKey]);
        const panelId = `perm-group-panel-${groupKey}`;

        return (
          <div
            key={groupKey}
            className="min-w-0 overflow-hidden rounded-2xl border bg-background/60 transition-colors"
          >
            <button
              type="button"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => toggleGroup(groupKey)}
              className="flex min-h-14 w-full min-w-0 items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <span className="truncate text-base font-semibold">
                  {t(`groups.${groupKey}`)}
                </span>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums",
                    activeCount > 0
                      ? "bg-primary/15 text-primary"
                      : "bg-muted text-muted-foreground",
                  )}
                >
                  {activeCount} / {groupItems.length}
                </span>
              </span>
              <ChevronDown
                aria-hidden="true"
                className={cn(
                  "size-5 shrink-0 text-muted-foreground transition-transform duration-150",
                  isOpen && "rotate-180",
                )}
              />
            </button>

            {isOpen && (
              <div id={panelId} className="border-t bg-muted/20 p-3 sm:p-4">
                {!disabled && groupItems.length > 1 && (
                  <div className="mb-3 flex justify-end">
                    <button
                      type="button"
                      onClick={() => onSetMany(keys, !allSelected)}
                      className="inline-flex min-h-11 items-center rounded-xl border bg-background px-3 text-xs font-semibold text-foreground transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    >
                      {allSelected ? t("clearCategory") : t("selectCategory")}
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {groupItems.map((item) => {
                    const checked = selected.includes(item.key);
                    return (
                      <label
                        key={item.key}
                        className={cn(
                          "flex min-h-12 min-w-0 cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring",
                          checked
                            ? "border-primary/40 bg-primary/8 text-foreground"
                            : "bg-background hover:bg-muted/40",
                          disabled && "cursor-not-allowed opacity-70",
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => onToggle(item.key)}
                          disabled={disabled}
                          className="sr-only"
                        />
                        <span
                          aria-hidden="true"
                          className={cn(
                            "grid size-5 shrink-0 place-items-center rounded-md border transition-colors",
                            checked
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-muted-foreground/40 bg-background",
                          )}
                        >
                          {checked && <Check className="size-3.5 stroke-[3]" />}
                        </span>
                        <span className="min-w-0 flex-1 break-words font-medium leading-snug">
                          {labelForKey(item)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
