/*
 * Query key factory for the admin surface (Web PLAN 9.1 / 9.2, decision D7).
 *
 * Admin identity is account-scoped (one active admin session), so the
 * keys carry no tenant slot. Every key starts with the "admin" prefix
 * so login, logout and me invalidations can match by prefix.
 */

export const adminKeys = {
  all: () => ["admin"] as const,
  me: () => [...adminKeys.all(), "me"] as const,
  login: () => [...adminKeys.all(), "login"] as const,
  logout: () => [...adminKeys.all(), "logout"] as const,
  businesses: (
    options: {
      status?: string | null;
      cursor?: string | null;
      limit?: number | null;
    } = {},
  ) =>
    [
      ...adminKeys.all(),
      "businesses",
      options.status ?? null,
      options.cursor ?? null,
      options.limit ?? null,
    ] as const,
  businessDetail: (businessId: string) =>
    [...adminKeys.all(), "businesses", "detail", businessId] as const,
  notifications: (
    businessId: string,
    filters: { from: string; to: string; type: string },
  ) =>
    [
      ...adminKeys.all(),
      "notifications",
      businessId,
      filters.from,
      filters.to,
      filters.type,
    ] as const,
  subscriptionHistory: (businessId: string, cursor?: string | null) =>
    [...adminKeys.all(), "subscriptions", businessId, cursor ?? null] as const,
};
