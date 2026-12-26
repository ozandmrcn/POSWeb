/* Admin and owner read different paths and keys; percent text is exact. */
import { describe, expect, it } from "vitest";
import {
  moneyKey,
  parseBasisPoints,
  paths,
} from "@/features/online-payments/api";

describe("online payment surfaces", () => {
  it("keeps the owner off the admin paths", () => {
    const owner = { kind: "owner", businessId: "b1" } as const;
    const admin = { kind: "admin", businessId: "b1" } as const;
    expect(Object.values(paths(owner)).join()).not.toContain("/admin/");
    expect(paths(admin).payments).toBe(
      "/v1/admin/online-payments/businesses/b1/payments",
    );
    expect(moneyKey(owner)).not.toEqual(moneyKey(admin));
  });

  it("turns percent text into basis points without float errors", () => {
    expect(parseBasisPoints("2,5")).toBe(250);
    expect(parseBasisPoints("0.29")).toBe(29);
    expect(parseBasisPoints("60")).toBeNull();
    expect(parseBasisPoints("abc")).toBeNull();
  });
});
