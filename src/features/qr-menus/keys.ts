/*
 * Query key factory for QR menus (Web PLAN 3.1m, decision D7).
 *
 * Every tenant-scoped key starts with the business slot so tenant-scoped
 * invalidation and cache resets can match by prefix. Mutation keys carry
 * only the slot plus the action: the qr menu id arrives with the mutation
 * variables, not when the hook is created, so it has no place in the key.
 * The public menu endpoints are unauthenticated and tenant-agnostic, so
 * their keys live under a separate `public` slot with no business id.
 */

export const qrMenuKeys = {
  all: (businessId: string | null) =>
    ["business", businessId, "qrMenus"] as const,
  list: (businessId: string | null) =>
    [...qrMenuKeys.all(businessId), "list"] as const,
  detail: (businessId: string | null, qrMenuId: string) =>
    [...qrMenuKeys.all(businessId), "detail", qrMenuId] as const,
  qr: (businessId: string | null, qrMenuId: string) =>
    [...qrMenuKeys.detail(businessId, qrMenuId), "qr"] as const,
  create: (businessId: string | null) =>
    [...qrMenuKeys.all(businessId), "create"] as const,
  update: (businessId: string | null) =>
    [...qrMenuKeys.all(businessId), "update"] as const,
  delete: (businessId: string | null) =>
    [...qrMenuKeys.all(businessId), "delete"] as const,
  public: {
    all: () => ["qrMenus", "public"] as const,
    detail: (qrMenuId: string) =>
      ["qrMenus", "public", "detail", qrMenuId] as const,
  },
};
