/*
 * Google sign-in proxy (backend Phase 34): same cookie handling as the
 * password login. The Firebase ID token only passes through.
 */
import type { NextRequest } from "next/server";
import { proxyTokenEndpoint } from "@/lib/auth/route-helpers";

export async function POST(request: NextRequest) {
  return proxyTokenEndpoint(request, "/v1/auth/google", {
    forwardAuthorization: false,
  });
}
