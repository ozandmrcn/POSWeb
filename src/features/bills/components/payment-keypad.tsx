/*
 * Keypad of the payment screen. It only edits the typed text; converting it to
 * kurus and deciding what it means is the payment screen's job.
 */
"use client";

import { Delete, Undo2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

/** Seven digits and two decimals: far above any cafe bill. */
const ENTRY_PATTERN = /^\d{0,7}([.,]\d{0,2})?$/;
const SPLIT_CHOICES = [2, 3, 4, 5, 6];

/*
 * One joined block like a card terminal (owner request): the keys touch and
 * the hairlines are the container showing through. So a key must stay opaque,
 * also when disabled, and its focus ring is drawn inside.
 */
const padClassName = "grid gap-px overflow-hidden rounded-2xl border bg-border";
const keyClassName =
  "grid min-h-14 min-w-0 place-items-center bg-background px-1 text-lg font-semibold tabular-nums transition-colors active:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:text-muted-foreground/60 [@media(hover:hover)]:hover:bg-accent";
const actionClassName = cn(keyClassName, "bg-muted text-sm sm:text-base");

export function PaymentKeypad({
  entry,
  onEntry,
  split,
  onSplit,
  onAll,
  canUndo,
  onUndo,
  disabled,
}: {
  entry: string;
  onEntry: (entry: string) => void;
  split: number | null;
  onSplit: (people: number | null) => void;
  onAll: () => void;
  canUndo: boolean;
  onUndo: () => void;
  disabled: boolean;
}) {
  const t = useTranslations("PaymentWorkspace");
  const separator = useLocale() === "tr" ? "," : ".";
  const type = (key: string) => {
    const next =
      key === separator && entry === "" ? `0${separator}` : `${entry}${key}`;
    if (ENTRY_PATTERN.test(next)) onEntry(next);
  };
  const digit = (key: string) => (
    <button
      key={key}
      type="button"
      disabled={disabled}
      onClick={() => type(key)}
      className={keyClassName}
    >
      {key}
    </button>
  );

  return (
    <div className="grid gap-2">
      <div
        role="group"
        aria-label={t("keypad")}
        className={cn(padClassName, "grid-cols-4")}
      >
        {["7", "8", "9"].map(digit)}
        <button
          type="button"
          disabled={disabled}
          onClick={onAll}
          className={actionClassName}
        >
          {t("all")}
        </button>
        {["4", "5", "6"].map(digit)}
        <button
          type="button"
          disabled={disabled}
          aria-label={t("splitEqually")}
          aria-pressed={split !== null}
          onClick={() => onSplit(split === null ? 2 : null)}
          className={cn(
            actionClassName,
            split !== null && "text-primary inset-ring-2 inset-ring-primary",
          )}
        >
          1/n
        </button>
        {["1", "2", "3"].map(digit)}
        <button
          type="button"
          disabled={disabled || !canUndo}
          onClick={onUndo}
          className={actionClassName}
        >
          <span className="flex min-w-0 items-center gap-1">
            <Undo2 aria-hidden="true" className="size-4 shrink-0" />
            {t("undo")}
          </span>
        </button>
        {digit(separator)}
        {digit("0")}
        <button
          type="button"
          disabled={disabled || entry === ""}
          aria-label={t("backspace")}
          onClick={() => onEntry(entry.slice(0, -1))}
          className={cn(actionClassName, "col-span-2")}
        >
          <Delete aria-hidden="true" className="size-6" />
        </button>
      </div>
      {split !== null && (
        <div
          role="group"
          aria-label={t("splitPeople")}
          className={cn(padClassName, "grid-cols-5")}
        >
          {SPLIT_CHOICES.map((people) => (
            <button
              key={people}
              type="button"
              disabled={disabled}
              aria-pressed={split === people}
              onClick={() => onSplit(people)}
              className={cn(
                actionClassName,
                split === people &&
                  "bg-primary text-primary-foreground [@media(hover:hover)]:hover:bg-primary",
              )}
            >
              1/{people}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
