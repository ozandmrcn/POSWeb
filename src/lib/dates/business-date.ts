/*
 * Business-calendar helpers for date-only POS inputs. The backend currently
 * defaults business report bucketing to Europe/Istanbul, while its public
 * business API does not expose a configurable timezone to the web client.
 * Keeping that default in one helper prevents browser UTC/local timezone drift
 * and makes the contract gap explicit until the backend exposes the field.
 */

export const DEFAULT_BUSINESS_TIMEZONE = "Europe/Istanbul";

export function formatBusinessDate(
  instant: Date = new Date(),
  timeZone: string = DEFAULT_BUSINESS_TIMEZONE,
): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);

  const values = new Map(
    parts
      .filter(
        (
          part,
        ): part is Intl.DateTimeFormatPart & {
          type: "year" | "month" | "day";
        } =>
          part.type === "year" || part.type === "month" || part.type === "day",
      )
      .map((part) => [part.type, part.value]),
  );

  return `${values.get("year")}-${values.get("month")}-${values.get("day")}`;
}

export function inclusiveDateDistance(from: string, to: string): number | null {
  const fromTime = dateInputToUtcTime(from);
  const toTime = dateInputToUtcTime(to);

  if (fromTime === null || toTime === null || toTime < fromTime) {
    return null;
  }

  return Math.floor((toTime - fromTime) / 86_400_000) + 1;
}

function dateInputToUtcTime(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const time = Date.UTC(year, month - 1, day);
  const date = new Date(time);

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return time;
}
