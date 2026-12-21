/*
 * Post-login intent and routing decisions (Web PLAN 12.2).
 *
 * The intent is a disposable UX hint only. It is never sent to the backend or
 * treated as a role. The backend-owned `me` response and the membership count
 * decide whether the user enters the workspace chooser or the POS dashboard.
 */
export type LoginIntent = "owner" | "staff";
export type UserRole = "OWNER" | "CASHIER" | "WAITER";

export interface PostLoginContext {
  activeBusinessId: string | null;
  userRole: UserRole | null;
  membershipCount: number;
}

export function getPostLoginPath(
  context: PostLoginContext,
): "/signed-in" | "/dashboard" {
  if (!context.activeBusinessId || context.membershipCount !== 1) {
    return "/signed-in";
  }
  return context.userRole ? "/dashboard" : "/signed-in";
}
