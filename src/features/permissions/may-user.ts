/*
 * "May this user do X?" — the one place that answers it. `/v1/auth/me` returns
 * the effective permissions the backend enforces: role defaults changed by the
 * owner, then by a member override. The answer only decides what is offered;
 * the backend still checks every request, so a `403` is always handled.
 *
 * Read-only access is a separate question (`businessStatus`): a permission says
 * who may act, the subscription says whether anyone may.
 */
import type { MeResponse, PermissionKey } from "@/lib/api/types";

/** The part of `/v1/auth/me` that decides; undefined while it loads. */
export type PermissionHolder =
  Partial<Pick<MeResponse, "userRole" | "permissions">> | null | undefined;

/** True when the user holds every given permission in the active business. */
export function mayUser(
  me: PermissionHolder,
  ...keys: readonly PermissionKey[]
): boolean {
  if (!me) return false;
  // An owner holds every key, also ones added after this build.
  if (me.userRole === "OWNER") return true;
  return keys.every((key) => me.permissions?.includes(key) ?? false);
}
