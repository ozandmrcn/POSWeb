/* Leaving kiosk mode: only with the PIN chosen at pairing. */
import { NextResponse, type NextRequest } from "next/server";
import { hashPin, readKiosk, writeKiosk } from "@/lib/auth/kiosk-cookie";
import { errorResponse, isSameOriginRequest } from "@/lib/auth/route-helpers";

/* Slows guessing at the tablet; the cookie holder is the only caller. */
const WRONG_PIN_DELAY_MS = 1500;

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request)) {
    return errorResponse(403, "FORBIDDEN", "Cross-origin request.");
  }
  const device = readKiosk(request);
  const body = (await request.json().catch(() => null)) as {
    pin?: string;
  } | null;
  if (device && hashPin(device.kioskId, body?.pin ?? "") !== device.pinHash) {
    await new Promise((resolve) => setTimeout(resolve, WRONG_PIN_DELAY_MS));
    return errorResponse(403, "FORBIDDEN", "Wrong PIN.");
  }
  const response = NextResponse.json({ ok: true });
  writeKiosk(response, null);
  return response;
}
