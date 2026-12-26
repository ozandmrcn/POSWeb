/*
 * Post-login intent and routing decisions (Web PLAN 12.2 / 19.4, D19).
 *
 * The corporate / employee choice is a plain UI preference stored on the
 * device. It is NEVER sent to the backend, never treated as a role, and never
 * grants or removes access. Backend-owned memberships decide everything.
 */
export type AccountIntent = "corporate" | "employee";
/** Backwards-compatible alias kept for any older imports. */
export type LoginIntent = AccountIntent;
export type UserRole = "OWNER" | "MANAGER" | "CASHIER" | "WAITER";

export interface RoutingMembership {
  businessId: string;
  role: UserRole;
}

export interface PostLoginContext {
  activeBusinessId: string | null;
  userRole: UserRole | null;
  membershipCount: number;
  intent?: AccountIntent;
  memberships?: readonly RoutingMembership[];
}

export interface PostLoginTarget {
  path: "/signed-in" | "/dashboard";
  switchBusinessId: string | null;
}

export const ACCOUNT_INTENT_STORAGE_KEY = "posweb.accountIntent";

export function isAccountIntent(value: unknown): value is AccountIntent {
  return value === "corporate" || value === "employee";
}

export function readStoredAccountIntent(): AccountIntent {
  if (typeof window === "undefined") return "corporate";
  try {
    const raw = window.localStorage.getItem(ACCOUNT_INTENT_STORAGE_KEY);
    return isAccountIntent(raw) ? raw : "corporate";
  } catch {
    return "corporate";
  }
}

export function writeStoredAccountIntent(intent: AccountIntent): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ACCOUNT_INTENT_STORAGE_KEY, intent);
  } catch {
    // Storage may be blocked in private browsing; ignore gracefully.
  }
}

export function roleMatchesIntent(
  role: UserRole,
  intent: AccountIntent,
): boolean {
  return intent === "corporate" ? role === "OWNER" : role !== "OWNER";
}

export function getPostLoginTarget(context: PostLoginContext): PostLoginTarget {
  const { activeBusinessId, intent, memberships } = context;

  if (intent && memberships) {
    const matches = memberships.filter((m) =>
      roleMatchesIntent(m.role, intent),
    );
    if (matches.length === 1) {
      const target = matches[0];
      return {
        path: "/dashboard",
        switchBusinessId:
          target.businessId !== activeBusinessId ? target.businessId : null,
      };
    }
    return { path: "/signed-in", switchBusinessId: null };
  }

  if (!activeBusinessId || context.membershipCount !== 1) {
    return { path: "/signed-in", switchBusinessId: null };
  }
  return {
    path: context.userRole ? "/dashboard" : "/signed-in",
    switchBusinessId: null,
  };
}

export function getPostLoginPath(
  context: PostLoginContext,
): "/signed-in" | "/dashboard" {
  return getPostLoginTarget(context).path;
}
