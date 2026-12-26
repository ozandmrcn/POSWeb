/* Customer refresh proxy: reads only the customer's cookie. */
import type { NextRequest } from "next/server";
import {
  CUSTOMER_COOKIE_SETTINGS,
  handleRefresh,
} from "@/lib/auth/route-helpers";

export async function POST(request: NextRequest) {
  return handleRefresh(
    request,
    CUSTOMER_COOKIE_SETTINGS,
    "/v1/customer/auth/refresh",
  );
}
