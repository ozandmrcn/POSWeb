/*
 * Admin refresh proxy (Web PLAN 9.1). Reads the admin refresh cookie,
 * rotates it with the backend `/v1/admin/auth/refresh`, always stores
 * the NEW refresh token, and returns only the access-side fields.
 */
import type { NextRequest } from "next/server";
import { ADMIN_COOKIE_SETTINGS, handleRefresh } from "@/lib/auth/route-helpers";

export async function POST(request: NextRequest) {
  return handleRefresh(
    request,
    ADMIN_COOKIE_SETTINGS,
    "/v1/admin/auth/refresh",
  );
}
