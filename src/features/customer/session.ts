/*
 * The optional customer account's session (backend Phase 42). It is a third,
 * separate surface: its own cookie, lock, channel and manager, and its token
 * only ever goes to `/v1/customer/*`.
 */
import { SessionManager } from "@/lib/session/session";

export const customerSession = new SessionManager({
  refreshEndpoint: "/api/customer/auth/refresh",
  logoutEndpoint: "/api/customer/auth/logout",
  channelName: "pos-customer-session",
  refreshLockName: "pos-customer-session-refresh",
});
