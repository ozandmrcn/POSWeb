/*
 * Query key factory for auth (Web PLAN 3.1b, decision D7).
 *
 * Every server-data key starts with the business slot so tenant-scoped
 * invalidation and cache resets can match by prefix. The current user
 * (`GET /v1/auth/me`) is the only cached auth read; it accepts the active
 * business id (or `null` while signed out / claim-less) in the slot. Login,
 * register and logout are mutations: they carry a mutation key for
 * observability but cache nothing. Login and logout invalidate the whole
 * `["business"]` prefix in their hooks so one user's server data can never
 * survive into the next user's session.
 */
export const authKeys = {
  all: (businessId: string | null) => ["business", businessId, "auth"] as const,
  me: (businessId: string | null) =>
    [...authKeys.all(businessId), "me"] as const,
  login: (businessId: string | null) =>
    [...authKeys.all(businessId), "login"] as const,
  register: (businessId: string | null) =>
    [...authKeys.all(businessId), "register"] as const,
  forgotPassword: (businessId: string | null) =>
    [...authKeys.all(businessId), "forgot-password"] as const,
  resetPassword: (businessId: string | null) =>
    [...authKeys.all(businessId), "reset-password"] as const,
  changePassword: (businessId: string | null) =>
    [...authKeys.all(businessId), "change-password"] as const,
  logout: (businessId: string | null) =>
    [...authKeys.all(businessId), "logout"] as const,
};
