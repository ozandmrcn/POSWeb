/*
 * Admin login proxy (Web PLAN 9.1). Forwards credentials to the backend
 * admin login endpoint, stores the refresh token in the httpOnly admin
 * cookie (`pos_admin_refresh_token`, path `/api/admin/auth`), and
 * returns only the access-side fields to the browser.
 */
import type { NextRequest } from "next/server";
import {
  ADMIN_COOKIE_SETTINGS,
  proxyTokenEndpoint,
} from "@/lib/auth/route-helpers";

export async function POST(request: NextRequest) {
  return proxyTokenEndpoint(
    request,
    "/v1/admin/auth/login",
    {
      forwardAuthorization: false,
    },
    ADMIN_COOKIE_SETTINGS,
  );
}
