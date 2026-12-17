/*
 * Query key factory for the admin surface (Web PLAN 9.1, decision D7).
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
  businesses: (options: { status?: string; cursor?: string; limit?: number }) =>
    [
      ...adminKeys.all(),
      "businesses",
      options.status,
      options.cursor,
      options.limit,
    ] as const,
};
