/*
 * The order itself: saved bill lines merged with unsaved changes, quantity
 * controls, notes, total and Save. The same panel is the side pane on tablets
 * and the content of the bottom sheet on phones, so both always agree.
 *
 * While there are unsaved changes the total is labelled as an estimate. Only
 * the backend knows the exact amount (discounts, current prices).
 */
"use client";

import { useState, type ReactNode } from "react";
import {
  Minus,
  NotebookPen,
  Plus,
  ReceiptText,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { OrderLine } from "../order-draft";

/** Backend limit for a line note. */
const NOTE_MAX_LENGTH = 120;

const stepButtonClassName =
  "grid size-11 shrink-0 place-items-center rounded-xl border bg-card transition-colors active:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-40 [@media(hover:hover)]:hover:bg-muted";

export interface OrderPanelProps {
  lines: OrderLine[];
  currency: string;
  totalKurus: number;
  dirty: boolean;
  canEdit: boolean;
  saving: boolean;
  /** An open bill without lines keeps the table occupied; explain why. */
  emptyBill: boolean;
  canIncrease: (line: OrderLine) => boolean;
  canDecrease: (line: OrderLine) => boolean;
  onIncrease: (line: OrderLine) => void;
  onDecrease: (line: OrderLine) => void;
  canRemove: (line: OrderLine) => boolean;
  onRemove: (line: OrderLine) => void;
  onNote: (line: OrderLine, note: string) => void;
  onSave: () => void;
  /** The order waits for approval instead of going onto the bill. */
  needsApproval?: boolean;
  /** Orders already waiting; not part of the lines or the total. */
  waiting?: ReactNode;
  /** Present only when the bill can be paid right now. */
  onContinueToPayment?: () => void;
}

export function OrderPanel({
  lines,
  currency,
  totalKurus,
  dirty,
  canEdit,
  saving,
  emptyBill,
  canIncrease,
  canDecrease,
  onIncrease,
  onDecrease,
  canRemove,
  onRemove,
  onNote,
  onSave,
  needsApproval = false,
  waiting,
  onContinueToPayment,
}: OrderPanelProps) {
  const t = useTranslations("OrderEntryPage");
  const locale = useLocale();
  const [noteKey, setNoteKey] = useState<string | null>(null);
  const [noteText, setNoteText] = useState("");
  const locked = !canEdit || saving;

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      {waiting}
      <ul className="pos-os-scrollbar grid min-h-0 flex-1 content-start gap-2 overflow-y-auto overscroll-contain">
        {lines.length === 0 && (
          <li className="grid min-h-40 place-items-center rounded-2xl border border-dashed p-5 text-center text-base text-muted-foreground">
            <span>
              <ShoppingBag aria-hidden="true" className="mx-auto mb-2 size-8" />
              {emptyBill ? t("emptyBill") : t("orderEmpty")}
            </span>
          </li>
        )}
        {lines.map((line) => {
          const name = line.productName;
          const decreasable = canDecrease(line);
          return (
            <li
              key={line.key}
              data-order-line={line.quantity === 0 ? "removed" : "active"}
              className={cn(
                "min-w-0 rounded-2xl border bg-background p-3",
                line.pendingQuantity > 0 && "border-primary/60",
                line.pendingQuantity < 0 && "border-destructive/50",
              )}
            >
              <div className="flex min-w-0 items-start justify-between gap-3">
                <div className="min-w-0">
                  <p
                    className={cn(
                      "text-base leading-snug font-semibold break-words",
                      line.quantity === 0 &&
                        "text-muted-foreground line-through",
                    )}
                  >
                    {name}
                  </p>
                  {line.note && (
                    <p className="text-sm break-words text-muted-foreground">
                      {line.note}
                    </p>
                  )}
                  {line.pendingQuantity !== 0 && (
                    <p
                      className={cn(
                        "text-sm font-semibold",
                        line.pendingQuantity > 0
                          ? "text-primary"
                          : "text-destructive",
                      )}
                    >
                      {line.pendingQuantity > 0
                        ? t("pendingAdd", { count: line.pendingQuantity })
                        : t("pendingRemove", { count: -line.pendingQuantity })}
                    </p>
                  )}
                </div>
                <span className="shrink-0 text-base font-semibold tabular-nums">
                  {formatMoney(
                    line.quantity * line.unitPriceKurus,
                    currency,
                    locale,
                  )}
                </span>
              </div>

              {canEdit && (
                <div className="mt-2 flex items-center gap-2">
                  <button
                    type="button"
                    aria-label={t("decrease", { name })}
                    title={
                      !decreasable && line.quantity > 0
                        ? t("cannotSplit")
                        : undefined
                    }
                    disabled={locked || !decreasable}
                    onClick={() => onDecrease(line)}
                    className={stepButtonClassName}
                  >
                    <Minus aria-hidden="true" className="size-5" />
                  </button>
                  <span className="min-w-7 text-center text-lg font-semibold tabular-nums">
                    {line.quantity}
                  </span>
                  <button
                    type="button"
                    aria-label={t("increase", { name })}
                    disabled={locked || !canIncrease(line)}
                    onClick={() => onIncrease(line)}
                    className={stepButtonClassName}
                  >
                    <Plus aria-hidden="true" className="size-5" />
                  </button>
                  <span className="flex-1" />
                  {line.pendingQuantity > 0 && (
                    <button
                      type="button"
                      aria-label={t("addNote", { name })}
                      aria-expanded={noteKey === line.key}
                      disabled={locked}
                      onClick={() => {
                        setNoteKey(noteKey === line.key ? null : line.key);
                        setNoteText(line.note ?? "");
                      }}
                      className={stepButtonClassName}
                    >
                      <NotebookPen aria-hidden="true" className="size-5" />
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={t("removeItem", { name })}
                    disabled={locked || line.quantity === 0 || !canRemove(line)}
                    onClick={() => onRemove(line)}
                    className={cn(stepButtonClassName, "text-destructive")}
                  >
                    <Trash2 aria-hidden="true" className="size-5" />
                  </button>
                </div>
              )}

              {noteKey === line.key && line.pendingQuantity > 0 && (
                // Applied on submit, not per key press: the note is part of the
                // line identity and changing it moves the units to another line.
                <form
                  className="mt-2 flex gap-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    onNote(line, noteText);
                    setNoteKey(null);
                  }}
                >
                  <input
                    value={noteText}
                    onChange={(event) => setNoteText(event.target.value)}
                    maxLength={NOTE_MAX_LENGTH}
                    aria-label={t("noteLabel", { name })}
                    placeholder={t("notePlaceholder")}
                    autoFocus
                    className="min-h-11 w-full min-w-0 rounded-xl border bg-card px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <Button type="submit" variant="outline">
                    {t("noteSave")}
                  </Button>
                </form>
              )}
            </li>
          );
        })}
      </ul>

      {/* A phone held sideways has very little height: total and actions share
          one row there, so the lines above stay usable. */}
      <div className="mt-3 shrink-0 border-t pt-3 [@media(max-height:30rem)]:mt-2 [@media(max-height:30rem)]:flex [@media(max-height:30rem)]:items-center [@media(max-height:30rem)]:gap-2 [@media(max-height:30rem)]:pt-2">
        <div className="flex items-baseline justify-between gap-3 [@media(max-height:30rem)]:min-w-0 [@media(max-height:30rem)]:flex-1 [@media(max-height:30rem)]:flex-col [@media(max-height:30rem)]:items-start [@media(max-height:30rem)]:gap-0">
          <span className="text-base text-muted-foreground">
            {dirty ? t("estimatedTotal") : t("total")}
          </span>
          <span className="text-2xl font-bold tabular-nums [@media(max-height:30rem)]:text-lg">
            {formatMoney(totalKurus, currency, locale)}
          </span>
        </div>
        {dirty && (
          <p className="text-sm text-muted-foreground [@media(max-height:30rem)]:sr-only">
            {t("estimateHint")}
          </p>
        )}
        {canEdit && (
          <Button
            type="button"
            size="lg"
            className="mt-3 h-14 w-full rounded-2xl text-lg font-semibold [@media(max-height:30rem)]:mt-0 [@media(max-height:30rem)]:h-12 [@media(max-height:30rem)]:w-auto"
            disabled={!dirty || saving}
            onClick={onSave}
          >
            {saving
              ? t("saving")
              : needsApproval
                ? t("sendForApproval")
                : t("save")}
          </Button>
        )}
        {onContinueToPayment && (
          <Button
            type="button"
            size="lg"
            variant="outline"
            className="mt-2 w-full rounded-2xl [@media(max-height:30rem)]:mt-0 [@media(max-height:30rem)]:w-auto"
            onClick={onContinueToPayment}
          >
            <ReceiptText aria-hidden="true" />
            {t("continueToPayment")}
          </Button>
        )}
      </div>
    </div>
  );
}
