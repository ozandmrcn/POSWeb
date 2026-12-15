/*
 * Create-business proxy (Web PLAN 3.2). `POST /v1/businesses` issues the
 * first token pair acting for a business, so it is proxied like login:
 * forward the current access token (claim-less accounts may create one),
 * store the new refresh token in the cookie, strip it from the body.
 */
import type { NextRequest } from "next/server";
import { proxyTokenEndpoint } from "@/lib/auth/route-helpers";

export async function POST(request: NextRequest) {
  return proxyTokenEndpoint(request, "/v1/businesses", {
    forwardAuthorization: true,
  });
}
