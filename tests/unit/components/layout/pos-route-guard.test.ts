/* Pure route/access rules for the POS guard (Web PLAN 3.5). */
import { describe, expect, it } from "vitest";
import {
  canAccessPath,
  getPosAccessState,
  isBillingPath,
  requiredPermissionForPath,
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

  it("gates POS routes by effective backend permissions", () => {
    expect(requiredPermissionForPath("/tables")).toBe("TABLES_READ");
    expect(requiredPermissionForPath("/menu")).toBe("CATALOG_READ");
    expect(requiredPermissionForPath("/bills")).toBe("BILLS_READ");
    expect(requiredPermissionForPath("/stock")).toBe("STOCK_READ");
    expect(requiredPermissionForPath("/qr-menus")).toBe("QR_MENUS_READ");
    expect(requiredPermissionForPath("/requests")).toBe("TABLE_REQUESTS_READ");
    expect(requiredPermissionForPath("/reports/daily")).toBe("REPORTS_READ");
    expect(requiredPermissionForPath("/analytics")).toBe("REPORTS_READ");
    expect(requiredPermissionForPath("/dashboard")).toBeNull();

    const limitedWaiter = {
      userRole: "WAITER" as const,
      permissions: ["TABLES_READ" as const],
    };
    expect(canAccessPath(limitedWaiter, "/tables")).toBe(true);
    expect(canAccessPath(limitedWaiter, "/menu")).toBe(false);
    expect(canAccessPath(limitedWaiter, "/qr-menus")).toBe(false);
    expect(canAccessPath(limitedWaiter, "/stock")).toBe(false);
    expect(canAccessPath(limitedWaiter, "/dashboard")).toBe(true);

    const owner = { userRole: "OWNER" as const, permissions: [] };
    expect(canAccessPath(owner, "/qr-menus")).toBe(true);
    expect(canAccessPath(owner, "/menu")).toBe(true);
    expect(canAccessPath(owner, "/staff")).toBe(true);
  });
});
