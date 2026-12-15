/*
 * Query key factory for subscription plans (Web PLAN 3.1, decision D7).
 *
 * Every key starts with the business slot so tenant-scoped invalidation and
 * cache resets can match by prefix. Plans are public catalogue data, so a
 * signed-out caller passes `null`; the slot stays explicit instead of
 * letting a future business-scoped key forget its tenant.
 */
export const planKeys = {
  all: (businessId: string | null) =>
    ["business", businessId, "billing", "plans"] as const,
  list: (businessId: string | null) =>
    [...planKeys.all(businessId), "list"] as const,
  subscription: (businessId: string | null) =>
    ["business", businessId, "billing", "subscription"] as const,
  checkout: (businessId: string | null) =>
    [...planKeys.subscription(businessId), "checkout"] as const,
  cancel: (businessId: string | null) =>
    [...planKeys.subscription(businessId), "cancel"] as const,
};
