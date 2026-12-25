/* Keys the backend added after the schema snapshot are still offered. */
import { describe, expect, it } from "vitest";
import { groupKeyForPermission } from "@/features/permissions/components/permission-group-accordion";
import { PERMISSION_KEYS } from "@/features/permissions/permissions-schemas";
import en from "../../../../messages/en.json";

describe("permission keys", () => {
  it("lists and groups the staff permissions", () => {
    for (const key of ["STAFF_PHONES_READ", "NOTIFICATIONS_SEND"] as const) {
      expect(PERMISSION_KEYS).toContain(key);
      expect(groupKeyForPermission(key)).toBe("staff");
    }
  });

  it("has a label for every key", () => {
    expect(Object.keys(en.Permissions.keys).sort()).toEqual(
      [...PERMISSION_KEYS].sort(),
    );
  });
});
