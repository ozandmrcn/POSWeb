/*
 * Switch-business proxy (Web PLAN 3.2). This backend endpoint issues a new
 * token pair, so it goes through the same cookie handling as login: the
 * browser's access token is forwarded to the backend, the new refresh
 * token replaces the cookie, and the body never carries it.
 */
import type { NextRequest } from "next/server";
import { proxyTokenEndpoint } from "@/lib/auth/route-helpers";

export async function POST(request: NextRequest) {
  return proxyTokenEndpoint(request, "/v1/auth/switch-business", {
    forwardAuthorization: true,
  });
}
