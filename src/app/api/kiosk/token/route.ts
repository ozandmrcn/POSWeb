/* A fresh kiosk access token from the paired device cookie. */
import type { NextRequest } from "next/server";
import {
  kioskTokenResponse,
  readKiosk,
  writeKiosk,
} from "@/lib/auth/kiosk-cookie";
import { errorResponse, isSameOriginRequest } from "@/lib/auth/route-helpers";

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return errorResponse(403, "FORBIDDEN", "Cross-origin request.");
  }
  const device = readKiosk(request);
  if (!device) return errorResponse(404, "NOT_FOUND", "Not paired.");
  const response = await kioskTokenResponse(request, device);
  // A revoked or wrong secret is forgotten: the tablet must be paired again.
  if (response.status === 401) writeKiosk(response, null);
  return response;
}
