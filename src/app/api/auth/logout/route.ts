/*
 * Logout proxy (Web PLAN 3.2). Revokes the session at the backend when a
 * refresh cookie exists and always clears the cookie, even when the
 * backend call fails.
 */
import type { NextRequest } from "next/server";
import { handleLogout } from "@/lib/auth/route-helpers";

export async function POST(request: NextRequest) {
  return handleLogout(request);
}
