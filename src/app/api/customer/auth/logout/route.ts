/* Customer logout proxy. */
import type { NextRequest } from "next/server";
import {
  CUSTOMER_COOKIE_SETTINGS,
  handleLogout,
} from "@/lib/auth/route-helpers";

export async function POST(request: NextRequest) {
  return handleLogout(
    request,
    CUSTOMER_COOKIE_SETTINGS,
    "/v1/customer/auth/logout",
  );
}
