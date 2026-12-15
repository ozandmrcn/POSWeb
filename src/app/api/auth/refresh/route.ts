/*
 * Refresh proxy (Web PLAN 3.2). Reads the refresh cookie, rotates it with
 * the backend, always stores the new refresh token, clears the cookie on
 * backend 401, and returns only the access-side fields.
 */
import type { NextRequest } from "next/server";
import { handleRefresh } from "@/lib/auth/route-helpers";

export async function POST(request: NextRequest) {
  return handleRefresh(request);
}
