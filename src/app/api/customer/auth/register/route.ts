/* Customer register proxy: the refresh token goes to the customer's own cookie. */
import type { NextRequest } from "next/server";
import {
  CUSTOMER_COOKIE_SETTINGS,
  proxyTokenEndpoint,
} from "@/lib/auth/route-helpers";

export async function POST(request: NextRequest) {
  return proxyTokenEndpoint(
    request,
    "/v1/customer/auth/register",
    { forwardAuthorization: false },
    CUSTOMER_COOKIE_SETTINGS,
  );
}
