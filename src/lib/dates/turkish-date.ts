/*
 * Turkish day-month-year text for date-only values and date fields.
 *
 * Values keep the ISO shape that the API and native date inputs use
 * (`YYYY-MM-DD`, or `YYYY-MM-DDTHH:mm`); only the text a person reads or types
 * is `GG.AA.YYYY`. The conversion works on the digits and never builds a local
 * `Date`, so a time zone cannot move the day.
 */
import { isCalendarDate } from "./business-date";

export type DateFieldType = "date" | "datetime-local";

const ISO_VALUE = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/;
const TYPED_DATE = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/;
const TYPED_DATE_TIME =
  /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})\s+(\d{1,2})[:.](\d{2})$/;

/** `2026-12-24` becomes `24.12.2026`; a time part is kept. */
export function toTurkishDate(value: string): string {
  const match = ISO_VALUE.exec(value);
  if (!match) return value;
  const [, year, month, day, hour, minute] = match;
  const date = `${day}.${month}.${year}`;
  return hour ? `${date} ${hour}:${minute}` : date;
}

/** A calendar day from the API as the reader's locale writes it. */
export function formatCalendarDate(value: string, locale: string): string {
  return locale === "tr" ? toTurkishDate(value) : value;
}

/** Typed Turkish text as an ISO value, or null while it is not a real date. */
export function parseTurkishDate(
  text: string,
  type: DateFieldType,
): string | null {
  const match = (type === "date" ? TYPED_DATE : TYPED_DATE_TIME).exec(
    text.trim(),
  );
  if (!match) return null;
  const [, day, month, year, hour, minute] = match;
  const date = `${year}-${month!.padStart(2, "0")}-${day!.padStart(2, "0")}`;
  if (!isCalendarDate(date)) return null;
  if (type === "date") return date;
  if (Number(hour) > 23 || Number(minute) > 59) return null;
  return `${date}T${hour!.padStart(2, "0")}:${minute}`;
}

/**
 * Adds the separators while digits are typed, because numeric phone keyboards
 * may not offer a dot. A separator typed early completes a single digit:
 * `5.` becomes `05.`.
 */
export function maskTurkishDate(text: string, type: DateFieldType): string {
  const sizes = type === "date" ? [2, 2, 4] : [2, 2, 4, 2, 2];
  const separators = [".", ".", " ", ":"];
  let output = "";
  let group = 0;
  let digits = "";
  for (const character of text) {
    const isDigit = /\d/.test(character);
    const full = digits.length === sizes[group];
    const last = group === sizes.length - 1;
    if (isDigit && !full) {
      digits += character;
      continue;
    }
    if (last) {
      if (isDigit) break;
      continue;
    }
    // A stray separator, or a year that is not finished yet.
    if (!isDigit && (digits === "" || (sizes[group] === 4 && !full))) continue;
    output += digits.padStart(2, "0") + separators[group];
    group += 1;
    digits = isDigit ? character : "";
  }
  return output + digits;
}
