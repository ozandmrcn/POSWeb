/* Minutes left on a call. */
import { describe, expect, it } from "vitest";
import { minutesLeft } from "@/features/requests/components/waiter-calls";

describe("minutesLeft", () => {
  it("rounds up and never goes below zero", () => {
    const now = Date.parse("2026-01-01T10:00:00Z");
    expect(minutesLeft("2026-01-01T10:02:30Z", now)).toBe(3);
    expect(minutesLeft("2026-01-01T09:00:00Z", now)).toBe(0);
  });
});
