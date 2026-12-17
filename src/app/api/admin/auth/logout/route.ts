/*
 * Admin logout proxy (Web PLAN 9.1). Revokes the admin session at the
 * backend when the admin refresh cookie exists and always clears the
 * admin cookie, even when the backend call fails.
 */
import type { NextRequest } from "next/server";
import { ADMIN_COOKIE_SETTINGS, handleLogout } from "@/lib/auth/route-helpers";

export async function POST(request: NextRequest) {
  return handleLogout(request, ADMIN_COOKIE_SETTINGS, "/v1/admin/auth/logout");
}
