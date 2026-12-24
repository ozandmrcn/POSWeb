// @vitest-environment jsdom
/*
 * Tests for corporate / employee intent routing (Phase 19.4, D19):
 * every cell of intent x memberships (none, one, several, only the other
 * group, both groups), active business switching, and plain device preference.
 */
import { beforeEach, describe, expect, it } from "vitest";
import {
  ACCOUNT_INTENT_STORAGE_KEY,
  getPostLoginTarget,
  readStoredAccountIntent,
  roleMatchesIntent,
  writeStoredAccountIntent,
} from "@/features/auth/role-routing";

describe("account intent preference", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("defaults to corporate and persists employee across reloads", () => {
    expect(readStoredAccountIntent()).toBe("corporate");
    writeStoredAccountIntent("employee");
    expect(window.localStorage.getItem(ACCOUNT_INTENT_STORAGE_KEY)).toBe(
      "employee",
    );
    expect(readStoredAccountIntent()).toBe("employee");
  });

  it("ignores unknown stored values", () => {
    window.localStorage.setItem(ACCOUNT_INTENT_STORAGE_KEY, "OWNER");
    expect(readStoredAccountIntent()).toBe("corporate");
  });
});

describe("roleMatchesIntent", () => {
  it("maps corporate to OWNER and employee to CASHIER/WAITER", () => {
    expect(roleMatchesIntent("OWNER", "corporate")).toBe(true);
    expect(roleMatchesIntent("CASHIER", "corporate")).toBe(false);
    expect(roleMatchesIntent("WAITER", "corporate")).toBe(false);
    expect(roleMatchesIntent("OWNER", "employee")).toBe(false);
    expect(roleMatchesIntent("CASHIER", "employee")).toBe(true);
    expect(roleMatchesIntent("WAITER", "employee")).toBe(true);
  });
});

describe("getPostLoginTarget", () => {
  const ownerBiz = { businessId: "biz-owner", role: "OWNER" as const };
  const ownerBiz2 = { businessId: "biz-owner-2", role: "OWNER" as const };
  const waiterBiz = { businessId: "biz-waiter", role: "WAITER" as const };
  const cashierBiz = { businessId: "biz-cashier", role: "CASHIER" as const };

  it("no memberships -> workspace chooser for both intents", () => {
    expect(
      getPostLoginTarget({
        activeBusinessId: null,
        userRole: null,
        membershipCount: 0,
        intent: "corporate",
        memberships: [],
      }),
    ).toEqual({ path: "/signed-in", switchBusinessId: null });
    expect(
      getPostLoginTarget({
        activeBusinessId: null,
        userRole: null,
        membershipCount: 0,
        intent: "employee",
        memberships: [],
      }),
    ).toEqual({ path: "/signed-in", switchBusinessId: null });
  });

  it("one matching membership opens dashboard without switching if active", () => {
    expect(
      getPostLoginTarget({
        activeBusinessId: "biz-owner",
        userRole: "OWNER",
        membershipCount: 1,
        intent: "corporate",
        memberships: [ownerBiz],
      }),
    ).toEqual({ path: "/dashboard", switchBusinessId: null });
  });

  it("one matching membership switches if another business is active", () => {
    expect(
      getPostLoginTarget({
        activeBusinessId: "biz-owner",
        userRole: "OWNER",
        membershipCount: 2,
        intent: "employee",
        memberships: [ownerBiz, cashierBiz],
      }),
    ).toEqual({ path: "/dashboard", switchBusinessId: "biz-cashier" });
  });

  it("multiple matching memberships open the workspace chooser", () => {
    expect(
      getPostLoginTarget({
        activeBusinessId: "biz-waiter",
        userRole: "WAITER",
        membershipCount: 2,
        intent: "employee",
        memberships: [waiterBiz, cashierBiz],
      }),
    ).toEqual({ path: "/signed-in", switchBusinessId: null });
    expect(
      getPostLoginTarget({
        activeBusinessId: "biz-owner",
        userRole: "OWNER",
        membershipCount: 2,
        intent: "corporate",
        memberships: [ownerBiz, ownerBiz2],
      }),
    ).toEqual({ path: "/signed-in", switchBusinessId: null });
  });

  it("only the other group opens workspace chooser instead of blocking sign-in", () => {
    expect(
      getPostLoginTarget({
        activeBusinessId: "biz-owner",
        userRole: "OWNER",
        membershipCount: 1,
        intent: "employee",
        memberships: [ownerBiz],
      }),
    ).toEqual({ path: "/signed-in", switchBusinessId: null });
  });
});
