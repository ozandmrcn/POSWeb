/*
 * Query key factory for businesses (Web PLAN 3.1c, decision D7).
 *
 * Keys use the same tenant prefix as auth (`["business", businessId,
 * ...]`) so the login/logout/switch resets — which clear or invalidate
 * the whole `["business"]` prefix — also clear every business entry and
 * no stale tenant data can survive an identity or business change. The
 * list key carries the ACTIVE business id in the slot for uniformity,
 * even though the list itself is account-scoped: after a switch the slot
 * changes, the old list entry is abandoned, and the reset has already
 * invalidated the prefix. Detail keys carry both the slot and the loaded
 * business id.
 */
export const businessKeys = {
  all: (businessId: string | null) =>
    ["business", businessId, "businesses"] as const,
  list: (businessId: string | null) =>
    [...businessKeys.all(businessId), "list"] as const,
  detail: (businessId: string | null, targetBusinessId: string) =>
    [...businessKeys.all(businessId), "detail", targetBusinessId] as const,
  create: (businessId: string | null) =>
    [...businessKeys.all(businessId), "create"] as const,
  switch: (businessId: string | null) =>
    [...businessKeys.all(businessId), "switch"] as const,
  update: (businessId: string | null) =>
    [...businessKeys.all(businessId), "update"] as const,
};
