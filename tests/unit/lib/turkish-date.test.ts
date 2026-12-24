/* Turkish day-month-year text: display, parsing and separators while typing. */
import { describe, expect, it } from "vitest";
import {
  formatCalendarDate,
  maskTurkishDate,
  parseTurkishDate,
} from "@/lib/dates/turkish-date";

describe("formatCalendarDate", () => {
  it("puts the day first in Turkish only", () => {
    expect(formatCalendarDate("2026-02-01", "tr")).toBe("01.02.2026");
    expect(formatCalendarDate("2026-02-01", "en")).toBe("2026-02-01");
  });
});

describe("parseTurkishDate", () => {
  it.each([
    ["01.02.2026", "2026-02-01"],
    ["1/2/2026", "2026-02-01"],
    ["31.02.2026", null],
    ["12.24.2026", null],
    ["01.02.20", null],
  ])("reads %s as day-month-year", (text, expected) => {
    expect(parseTurkishDate(text, "date")).toBe(expected);
  });

  it("reads and checks a time", () => {
    const read = (text: string) => parseTurkishDate(text, "datetime-local");
    expect(read("24.12.2026 09:05")).toBe("2026-12-24T09:05");
    expect(read("24.12.2026 24:00")).toBeNull();
    expect(read("24.12.2026")).toBeNull();
  });
});

describe("maskTurkishDate", () => {
  it.each([
    ["24", "24"],
    ["241", "24.1"],
    ["24122026", "24.12.2026"],
    ["241220269", "24.12.2026"],
    ["5.", "05."],
    ["5.1.2026", "05.01.2026"],
    ["24..", "24."],
  ])("completes %s", (text, expected) => {
    expect(maskTurkishDate(text, "date")).toBe(expected);
  });

  it("continues with the time", () => {
    expect(maskTurkishDate("241220260905", "datetime-local")).toBe(
      "24.12.2026 09:05",
    );
  });
});
