import { describe, expect, it } from "vitest";
import {
  DEFAULT_BUSINESS_TIMEZONE,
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

  it("counts both endpoints and rejects invalid ordering", () => {
    expect(inclusiveDateDistance("2026-01-01", "2026-01-01")).toBe(1);
    expect(inclusiveDateDistance("2026-01-01", "2026-01-02")).toBe(2);
    expect(inclusiveDateDistance("2026-01-02", "2026-01-01")).toBeNull();
    expect(inclusiveDateDistance("2026-02-30", "2026-03-01")).toBeNull();
  });
});
