/*
 * Server-only: a paired kiosk's secret lives in an httpOnly cookie, never in
 * script-readable storage. Route handlers trade it for short access tokens.
 * The leave-kiosk PIN is kept beside it as a salted hash.
 */
import { createHash } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { errorResponse, forwardedClientIpHeaders } from "./route-helpers";

export const KIOSK_COOKIE = "pos_kiosk_device";
const MAX_AGE_SECONDS = 365 * 24 * 60 * 60;

export interface KioskDevice {
  kioskId: string;
  kioskSecret: string;
  pinHash: string;
}

export function hashPin(kioskId: string, pin: string): string {
  return createHash("sha256").update(`${kioskId}:${pin}`).digest("hex");
}

export function readKiosk(request: NextRequest): KioskDevice | null {
  const raw = request.cookies.get(KIOSK_COOKIE)?.value;
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<KioskDevice>;
    return value.kioskId && value.kioskSecret && value.pinHash
      ? (value as KioskDevice)
      : null;
  } catch {
    return null;
  }
}

export function writeKiosk(
  response: NextResponse,
  device: KioskDevice | null,
): void {
  response.cookies.set(KIOSK_COOKIE, device ? JSON.stringify(device) : "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/api/kiosk",
    maxAge: device ? MAX_AGE_SECONDS : 0,
  });
}

/** Asks the backend for a token; the secret is never in the answer. */
export async function kioskTokenResponse(
  request: NextRequest,
  device: Pick<KioskDevice, "kioskId" | "kioskSecret">,
): Promise<NextResponse> {
  const origin = (
    process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000"
  ).replace(/\/+$/, "");
  const headers = forwardedClientIpHeaders(request);
  headers.set("Content-Type", "application/json");
  let response: Response;
  try {
    response = await fetch(`${origin}/v1/kiosk/token`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        kioskId: device.kioskId,
        kioskSecret: device.kioskSecret,
      }),
      cache: "no-store",
    });
  } catch {
    return errorResponse(502, "INTERNAL_ERROR", "The request failed.");
  }
  const body = (await response.json().catch(() => null)) as {
    accessToken?: string;
    expiresIn?: number;
    error?: { code?: string };
  } | null;
  if (!response.ok || !body?.accessToken) {
    return errorResponse(
      response.ok ? 502 : response.status,
      body?.error?.code ?? "INTERNAL_ERROR",
      "The kiosk could not sign in.",
    );
  }
  return NextResponse.json({
    accessToken: body.accessToken,
    expiresIn: body.expiresIn,
  });
}
