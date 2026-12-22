/* Pure route/access rules for the POS guard (Web PLAN 3.5). */
import { describe, expect, it } from "vitest";
import {
  getPosAccessState,
  isBillingPath,
  roleCanAccessPath,
  requiredRoleForPath,
} from "@/components/layout/pos-route-guard";

describe("POS access state", () => {
  it("maps backend business statuses to access levels", () => {
    expect(getPosAccessState("ACTIVE")).toBe("FULL");
    expect(getPosAccessState("CANCELLED")).toBe("READ_ONLY");
    expect(getPosAccessState("EXPIRED")).toBe("READ_ONLY");
    expect(getPosAccessState("PENDING_PAYMENT")).toBe("NONE");
    expect(getPosAccessState("PAST_DUE")).toBe("NONE");
    expect(getPosAccessState(null)).toBe("FULL");
  });
});

describe("POS role routes", () => {
  it("keeps staff and subscription owner-only", () => {
    expect(requiredRoleForPath("/staff")).toBe("OWNER");
    expect(requiredRoleForPath("/subscription")).toBe("OWNER");
    expect(requiredRoleForPath("/tables")).toBeNull();
    expect(requiredRoleForPath("/analytics/daily")).toBe("OWNER_OR_CASHIER");
    expect(requiredRoleForPath("/reports/daily")).toBe("OWNER_OR_CASHIER");
    expect(roleCanAccessPath("OWNER", "OWNER_OR_CASHIER")).toBe(true);
    expect(roleCanAccessPath("CASHIER", "OWNER_OR_CASHIER")).toBe(true);
    expect(roleCanAccessPath("WAITER", "OWNER_OR_CASHIER")).toBe(false);
  });

  it("keeps the staff work center available only to cashier and waiter roles", () => {
    expect(requiredRoleForPath("/staff-workspace")).toBe("STAFF");
    expect(requiredRoleForPath("/staff-workspace/profile")).toBe("STAFF");
    expect(roleCanAccessPath("CASHIER", "STAFF")).toBe(true);
    expect(roleCanAccessPath("WAITER", "STAFF")).toBe(true);
    expect(roleCanAccessPath("OWNER", "STAFF")).toBe(false);
    expect(roleCanAccessPath(null, "STAFF")).toBe(false);
  });

  it("keeps the payment return route reachable for pending businesses", () => {
    expect(isBillingPath("/payment")).toBe(true);
    expect(isBillingPath("/payment/return")).toBe(true);
    expect(isBillingPath("/tables")).toBe(false);
  });
});
