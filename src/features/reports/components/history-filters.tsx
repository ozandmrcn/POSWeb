/*
 * Filters of the reports history (Web PLAN 25.2): status, order, date (a day or
 * a range, with presets), payment method, bill type, table and, for the owner,
 * who handled the bill. On phones everything but the status sits behind one
 * button so the list stays in view. The values are only request parameters;
 * the backend does the filtering.
 */
"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatBusinessDate } from "@/lib/dates/business-date";

export interface HistoryFilterValues {
  status: "CLOSED" | "CANCELLED";
  sort: "newest" | "oldest";
  dateField: "openedAt" | "closedAt";
  /** Business days as YYYY-MM-DD; a single day has both equal. */
  from?: string;
  to?: string;
  actorUserId?: string;
  paymentMethod?: "CASH" | "CARD" | "MEAL_VOUCHER" | "OTHER";
  billType?: "DINE_IN" | "TAKEAWAY" | "COUNTER";
  tableId?: string;
}

export const DEFAULT_HISTORY_FILTERS: HistoryFilterValues = {
  status: "CLOSED",
  sort: "newest",
  dateField: "closedAt",
};

interface Option {
  value: string;
  label: string;
}

/** The business day `days` before today. */
function daysAgo(days: number): string {
  return formatBusinessDate(new Date(Date.now() - days * 86_400_000));
}

const PRESETS = [
  { key: "today", from: 0, to: 0 },
  { key: "yesterday", from: 1, to: 1 },
  { key: "lastWeek", from: 6, to: 0 },
] as const;

export function HistoryFilters({
  values,
  tables,
  people,
  onChange,
  onClear,
}: {
  values: HistoryFilterValues;
  tables: Option[];
  /** Null hides the person filter (only the owner may list staff). */
  people: Option[] | null;
  onChange: (patch: Partial<HistoryFilterValues>) => void;
  onClear: () => void;
}) {
  const t = useTranslations("ReportsHistoryPage");
  const [open, setOpen] = useState(false);
  const changed = (
    Object.keys({ ...values, ...DEFAULT_HISTORY_FILTERS }) as Array<
      keyof HistoryFilterValues
    >
  ).some((key) => values[key] !== DEFAULT_HISTORY_FILTERS[key]);

  const toggle = <T extends string>(
    label: string,
    current: T,
    options: Array<{ value: T; label: string }>,
    onSelect: (value: T) => void,
  ) => (
    <div
      role="group"
      aria-label={label}
      className="grid min-w-0 auto-cols-fr grid-flow-col gap-1 rounded-2xl border bg-card p-1 shadow-sm"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={current === option.value}
          onClick={() => onSelect(option.value)}
          className="min-h-11 min-w-0 rounded-xl px-3 text-sm font-medium hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:bg-primary aria-pressed:text-primary-foreground"
        >
          {option.label}
        </button>
      ))}
    </div>
  );

  const select = (
    id: string,
    label: string,
    all: string,
    value: string | undefined,
    options: Option[],
    onSelect: (value: string | undefined) => void,
  ) => {
    // The "all" entry has a null value, which is how a choice is undone.
    const items = [{ value: null as string | null, label: all }, ...options];
    return (
      <div className="min-w-0">
        <label
          htmlFor={id}
          className="text-sm font-medium text-muted-foreground"
        >
          {label}
        </label>
        <Select
          id={id}
          items={items}
          value={value ?? null}
          onValueChange={(next) =>
            onSelect((next as string | null) ?? undefined)
          }
        >
          <SelectTrigger className="mt-1 w-full min-w-0">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {items.map((item) => (
              <SelectItem key={item.value ?? "all"} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    );
  };

  const dateInput = (key: "from" | "to") => (
    <div className="min-w-0">
      <label
        htmlFor={`${key}-filter`}
        className="text-sm font-medium text-muted-foreground"
      >
        {t(key)}
      </label>
      <Input
        id={`${key}-filter`}
        type="date"
        value={values[key] ?? ""}
        onChange={(event) =>
          onChange({ [key]: event.target.value || undefined })
        }
        className="mt-1 min-h-11 w-full min-w-0 text-base"
      />
    </div>
  );

  return (
    <div className="mt-5 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        {toggle(
          t("statusLabel"),
          values.status,
          [
            { value: "CLOSED", label: t("statusClosed") },
            { value: "CANCELLED", label: t("statusCancelled") },
          ],
          (status) => onChange({ status }),
        )}
        <Button
          type="button"
          variant="outline"
          aria-expanded={open}
          aria-controls="history-filter-panel"
          onClick={() => setOpen((current) => !current)}
          className="min-h-11 sm:hidden"
        >
          <SlidersHorizontal aria-hidden="true" />
          {t("filters")}
        </Button>
        {changed && (
          <Button
            type="button"
            variant="ghost"
            onClick={onClear}
            className="min-h-11"
          >
            {t("clearFilters")}
          </Button>
        )}
      </div>

      <div
        id="history-filter-panel"
        className={`${open ? "block" : "hidden"} space-y-3 rounded-3xl border bg-card/60 p-3 sm:block sm:p-4`}
      >
        <div className="flex flex-wrap gap-2">
          {toggle(
            t("sortLabel"),
            values.sort,
            [
              { value: "newest", label: t("sortNewest") },
              { value: "oldest", label: t("sortOldest") },
            ],
            (sort) => onChange({ sort }),
          )}
          {toggle(
            t("dateFieldLabel"),
            values.dateField,
            [
              { value: "openedAt", label: t("dateFieldOpened") },
              { value: "closedAt", label: t("dateFieldClosed") },
            ],
            (dateField) => onChange({ dateField }),
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((preset) => {
            const from = daysAgo(preset.from);
            const to = daysAgo(preset.to);
            const active = values.from === from && values.to === to;
            return (
              <Button
                key={preset.key}
                type="button"
                variant={active ? "default" : "outline"}
                aria-pressed={active}
                // Pressing the active one again removes the date filter.
                onClick={() =>
                  onChange(
                    active ? { from: undefined, to: undefined } : { from, to },
                  )
                }
                className="min-h-11"
              >
                {t(preset.key)}
              </Button>
            );
          })}
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-3 min-[28rem]:grid-cols-2 lg:grid-cols-3">
          {dateInput("from")}
          {dateInput("to")}
          {select(
            "payment-method-filter",
            t("paymentMethodLabel"),
            t("paymentMethodPlaceholder"),
            values.paymentMethod,
            [
              { value: "CASH", label: t("paymentMethod.cash") },
              { value: "CARD", label: t("paymentMethod.card") },
              { value: "MEAL_VOUCHER", label: t("paymentMethod.mealVoucher") },
              { value: "OTHER", label: t("paymentMethod.other") },
            ],
            (value) =>
              onChange({
                paymentMethod: value as HistoryFilterValues["paymentMethod"],
              }),
          )}
          {select(
            "bill-type-filter",
            t("billTypeLabel"),
            t("billTypePlaceholder"),
            values.billType,
            [
              { value: "DINE_IN", label: t("billType.dineIn") },
              { value: "TAKEAWAY", label: t("billType.takeaway") },
              { value: "COUNTER", label: t("billType.counter") },
            ],
            (value) =>
              onChange({ billType: value as HistoryFilterValues["billType"] }),
          )}
          {select(
            "table-filter",
            t("tableLabel"),
            t("tablePlaceholder"),
            values.tableId,
            tables,
            (tableId) => onChange({ tableId }),
          )}
          {people &&
            select(
              "actor-filter",
              t("actor"),
              t("actorPlaceholder"),
              values.actorUserId,
              people,
              (actorUserId) => onChange({ actorUserId }),
            )}
        </div>
      </div>
    </div>
  );
}
