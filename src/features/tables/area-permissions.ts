/*
 * What the user may do with table areas. Each action has its own permission,
 * and none of them works while the subscription makes the cafe read-only.
 */
import {
  mayUser,
  type PermissionHolder,
} from "@/features/permissions/may-user";
import type { MeResponse } from "@/lib/api/types";

export function areaPermissions(
  me:
    | (PermissionHolder & Partial<Pick<MeResponse, "businessStatus">>)
    | undefined,
) {
  const active = me?.businessStatus === "ACTIVE";
  const can = {
    create: active && mayUser(me, "TABLE_AREAS_CREATE"),
    rename: active && mayUser(me, "TABLE_AREAS_UPDATE"),
    remove: active && mayUser(me, "TABLE_AREAS_DELETE"),
    reorder: active && mayUser(me, "TABLE_AREAS_REORDER"),
    assign: active && mayUser(me, "TABLE_AREAS_ASSIGN"),
  };
  return { ...can, any: Object.values(can).some(Boolean) };
}
