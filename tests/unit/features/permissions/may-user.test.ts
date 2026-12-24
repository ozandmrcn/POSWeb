/* One helper answers "may this user do X" (Web PLAN 18.2). */
import { describe, expect, it } from "vitest";
import { mayUser } from "@/features/permissions/may-user";
import { PERMISSION_KEYS } from "@/features/permissions/permissions-schemas";
import {
  mayUseTableAction,
  type TableAction,
} from "@/features/tables/table-actions";
import type { PermissionKey } from "@/lib/api/types";
import { staffMember } from "./role-permissions";

const AREA_KEYS = PERMISSION_KEYS.filter((key) =>
  key.startsWith("TABLE_AREAS_"),
);

describe("mayUser", () => {
  it("knows the five area permissions", () => {
    expect(AREA_KEYS).toHaveLength(5);
  });

  it.each(AREA_KEYS)(
    "gives %s to an owner, and to staff only on request",
    (key) => {
      expect(mayUser({ userRole: "OWNER", permissions: [] }, key)).toBe(true);
      expect(mayUser(staffMember("CASHIER"), key)).toBe(false);
      expect(mayUser(staffMember("CASHIER", key), key)).toBe(true);
      expect(mayUser(staffMember("WAITER", key), key)).toBe(true);
    },
  );

  it("needs every requested key", () => {
    const me = {
      userRole: "CASHIER" as const,
      permissions: ["BILLS_CLOSE" as const],
    };
    expect(mayUser(me, "BILLS_CLOSE", "BILLS_PAYMENT")).toBe(false);
  });

  it("denies while the user is unknown or the list is missing", () => {
    expect(mayUser(undefined, "TABLES_READ")).toBe(false);
    expect(mayUser({ userRole: "CASHIER" }, "TABLES_READ")).toBe(false);
  });
});

describe("mayUseTableAction", () => {
  const without = (...keys: PermissionKey[]) => {
    const me = staffMember("CASHIER");
    return {
      ...me,
      permissions: me.permissions.filter((key) => !keys.includes(key)),
    };
  };

  it.each<[TableAction, PermissionKey]>([
    ["pay", "BILLS_PAYMENT"],
    ["quickPay", "BILLS_PAYMENT"],
    ["quickPay", "BILLS_CLOSE"],
    ["cancelBill", "BILLS_CANCEL"],
    ["printReceipt", "RECEIPTS_CREATE"],
    ["moveTable", "BILLS_MOVE"],
    ["mergeTables", "TABLES_LINK"],
    ["separateTables", "TABLES_LINK"],
    ["transferBill", "BILLS_MERGE"],
    ["sendToKitchen", "BILLS_SEND_KITCHEN"],
    ["editAction", "TABLES_WRITE"],
    ["deleteConfirmAction", "TABLES_WRITE"],
  ])("%s follows %s, not the role", (action, key) => {
    expect(mayUseTableAction(staffMember("CASHIER"), action)).toBe(true);
    expect(mayUseTableAction(without(key), action)).toBe(false);
  });

  it("lets a waiter do what the owner added", () => {
    expect(mayUseTableAction(staffMember("WAITER"), "cancelBill")).toBe(false);
    expect(
      mayUseTableAction(staffMember("WAITER", "BILLS_CANCEL"), "cancelBill"),
    ).toBe(true);
  });
});
