/*
 * Date field that follows the app language. Browsers draw native date inputs
 * in the *browser's* language and ignore the page's `lang`, so an English
 * browser shows month-day-year on the Turkish site. Turkish therefore gets a
 * `GG.AA.YYYY` text field with a button for the native calendar; other
 * languages keep the native input.
 *
 * `value` and `onValueChange` use the native ISO shape in both cases, and an
 * unfinished or impossible date reports "" exactly like a native input.
 */
"use client";

import { useRef, useState } from "react";
import { CalendarDays } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  type DateFieldType,
  maskTurkishDate,
  parseTurkishDate,
  toTurkishDate,
} from "@/lib/dates/turkish-date";
import { cn } from "@/lib/utils";

interface DateInputProps {
  id: string;
  /** Visible label text; it also names the calendar button. */
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  type?: DateFieldType;
  min?: string;
  max?: string;
  className?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}

export function DateInput(props: DateInputProps) {
  const locale = useLocale();
  if (locale === "tr") return <TurkishDateInput {...props} />;

  return (
    <input
      id={props.id}
      type={props.type ?? "date"}
      value={props.value}
      min={props.min}
      max={props.max}
      aria-invalid={props["aria-invalid"]}
      aria-describedby={props["aria-describedby"]}
      className={props.className}
      onChange={(event) => props.onValueChange(event.target.value)}
    />
  );
}

function TurkishDateInput({
  id,
  label,
  value,
  onValueChange,
  type = "date",
  min,
  max,
  className,
  "aria-invalid": ariaInvalid,
  "aria-describedby": describedBy,
}: DateInputProps) {
  const t = useTranslations("DateInput");
  const picker = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  // The typed text wins only while it still means the current value; a value
  // set from outside (the "Today" button, the calendar) replaces it.
  const draftIsCurrent =
    draft !== null && (parseTurkishDate(draft, type) ?? "") === value;
  const text = draftIsCurrent ? draft : toTurkishDate(value);
  const unreadable = !editing && text !== "" && value === "";

  const openCalendar = () => {
    const input = picker.current;
    if (!input) return;
    try {
      input.showPicker();
    } catch {
      // Older browsers have no showPicker; focusing opens theirs, if any.
      input.focus();
      input.click();
    }
  };

  return (
    <div className="relative min-w-0">
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder={t(type === "date" ? "placeholder" : "placeholderWithTime")}
        value={text}
        aria-invalid={ariaInvalid || unreadable || undefined}
        aria-describedby={describedBy}
        onFocus={() => setEditing(true)}
        onBlur={() => {
          setEditing(false);
          // Tidy "5.1.2026" into "05.01.2026"; keep unreadable text to correct.
          if (value !== "") setDraft(null);
        }}
        onChange={(event) => {
          const { value: next, selectionStart } = event.target;
          // Mask only while appending: rewriting the text during an edit in
          // the middle would throw the caret to the end.
          const appending =
            next.length > text.length && selectionStart === next.length;
          const typed = appending ? maskTurkishDate(next, type) : next;
          setDraft(typed);
          onValueChange(parseTurkishDate(typed, type) ?? "");
        }}
        className={cn(className, "pr-12 aria-invalid:border-destructive")}
      />
      {/* Only anchors the native calendar; the text field is the control. */}
      <input
        ref={picker}
        type={type}
        value={value}
        min={min}
        max={max}
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => {
          setDraft(null);
          onValueChange(event.target.value);
        }}
        className="pointer-events-none absolute right-0 bottom-0 h-12 w-11 opacity-0"
      />
      <button
        type="button"
        aria-label={t("openCalendar", { field: label })}
        onClick={openCalendar}
        className="absolute right-0 bottom-0 grid h-12 w-11 place-items-center rounded-r-xl text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <CalendarDays aria-hidden="true" className="size-5" />
      </button>
    </div>
  );
}
