/*
 * Login proxy (Web PLAN 3.2). Forwards credentials to the backend login
 * endpoint, stores the refresh token in the httpOnly user cookie, and
 * returns only the access-side fields to the browser.
 */
import type { NextRequest } from "next/server";
import { proxyTokenEndpoint } from "@/lib/auth/route-helpers";

export async function POST(request: NextRequest) {
  return proxyTokenEndpoint(request, "/v1/auth/login", {
    forwardAuthorization: false,
  });
}
