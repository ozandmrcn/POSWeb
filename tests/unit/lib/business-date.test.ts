import { describe, expect, it } from "vitest";
import {
  DEFAULT_BUSINESS_TIMEZONE,
  businessDayBounds,
  formatBusinessDate,
  inclusiveDateDistance,
} from "@/lib/dates/business-date";

describe("business date helpers", () => {
  it("uses the business timezone when a UTC instant crosses midnight", () => {
    expect(DEFAULT_BUSINESS_TIMEZONE).toBe("Europe/Istanbul");
    expect(formatBusinessDate(new Date("2026-01-05T22:30:00.000Z"))).toBe(
      "2026-01-06",
    );
  });

  it("turns a business day into its first and last instant", () => {
    expect(businessDayBounds("2026-12-24")).toEqual({
      start: "2026-12-23T21:00:00.000Z",
      end: "2026-12-24T20:59:59.999Z",
    });
    // Clocks go forward in Berlin on this day: it lasts 23 hours.
    expect(businessDayBounds("2026-03-29", "Europe/Berlin")).toEqual({
      start: "2026-03-28T23:00:00.000Z",
      end: "2026-03-29T21:59:59.999Z",
    });
    expect(businessDayBounds("")).toBeNull();
  });

  it("counts both endpoints and rejects invalid ordering", () => {
    expect(inclusiveDateDistance("2026-01-01", "2026-01-01")).toBe(1);
    expect(inclusiveDateDistance("2026-01-01", "2026-01-02")).toBe(2);
    expect(inclusiveDateDistance("2026-01-02", "2026-01-01")).toBeNull();
    expect(inclusiveDateDistance("2026-02-30", "2026-03-01")).toBeNull();
  });
});
