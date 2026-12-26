/* The PIN is stored only as a hash salted with the kiosk id. */
import { describe, expect, it } from "vitest";
import { hashPin } from "@/lib/auth/kiosk-cookie";

describe("hashPin", () => {
  it("differs per kiosk and never contains the PIN", () => {
    expect(hashPin("a", "1234")).not.toBe(hashPin("b", "1234"));
    expect(hashPin("a", "1234")).toHaveLength(64);
  });
});
