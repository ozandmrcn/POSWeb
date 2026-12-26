/* Pairs this browser as a kiosk and sets its leave PIN. */
import type { NextRequest } from "next/server";
import {
  hashPin,
  kioskTokenResponse,
  writeKiosk,
} from "@/lib/auth/kiosk-cookie";
import { errorResponse, isSameOriginRequest } from "@/lib/auth/route-helpers";

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return errorResponse(403, "FORBIDDEN", "Cross-origin request.");
  }
  const body = (await request.json().catch(() => null)) as {
    kioskId?: string;
    kioskSecret?: string;
    pin?: string;
  } | null;
  if (
    !body?.kioskId ||
    !body.kioskSecret ||
    !/^\d{4,8}$/.test(body.pin ?? "")
  ) {
    return errorResponse(400, "VALIDATION_ERROR", "Invalid pairing.");
  }
  const device = { kioskId: body.kioskId, kioskSecret: body.kioskSecret };
  const response = await kioskTokenResponse(request, device);
  if (response.ok) {
    writeKiosk(response, {
      ...device,
      pinHash: hashPin(body.kioskId, body.pin!),
    });
  }
  return response;
}
