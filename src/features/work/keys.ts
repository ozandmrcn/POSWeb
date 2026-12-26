/* Query keys for the work counter of the active business. */
export const workKeys = {
  all: (businessId: string | null) => ["business", businessId, "work"] as const,
  status: (businessId: string | null) =>
    [...workKeys.all(businessId), "status"] as const,
  settings: (businessId: string | null) =>
    [...workKeys.all(businessId), "settings"] as const,
  ownLog: (businessId: string | null, from: string, to: string) =>
    [...workKeys.all(businessId), "own-log", from, to] as const,
  log: (
    businessId: string | null,
    from: string,
    to: string,
    staffMemberId: string,
  ) => [...workKeys.all(businessId), "log", from, to, staffMemberId] as const,
  totals: (businessId: string | null, from: string, to: string) =>
    [...workKeys.all(businessId), "totals", from, to] as const,
};
