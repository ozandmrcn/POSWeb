/*
 * Shared pieces for the token-issuing business hooks (Web PLAN 3.4).
 *
 * Create-business and switch-business both return fresh backend tokens
 * through our `/api/auth/*` handlers, so their browser-visible body is
 * the stripped `Omit<AuthTokens, "refreshToken">` and the access token is
 * adopted into the SessionManager exactly like login. Both also change
 * the tenant identity, so both run the same cache reset afterwards:
 * remove every `["business"]`-prefixed entry (the previous tenant's
 * server data must not be readable after the switch) and invalidate the
 * prefix so still-mounted queries (me, business list) refetch under the
 * new identity instead of showing stale tenant data.
 */
import type { QueryClient } from "@tanstack/react-query";
import type { AuthTokens } from "@/lib/api/types";

/** Body returned by the create/switch handlers: backend tokens minus the cookie-only refresh token. */
export type BusinessTokenResponse = Omit<AuthTokens, "refreshToken">;

export async function resetTenantQueries(
  queryClient: QueryClient,
): Promise<void> {
  queryClient.removeQueries({ queryKey: ["business"] });
  await queryClient.invalidateQueries({ queryKey: ["business"] });
}
