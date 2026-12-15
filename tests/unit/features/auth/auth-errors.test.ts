/*
 * Auth error mapper tests (Web PLAN 3.3). The mapper is the one place
 * stable backend codes become display keys; these cases pin the generic
 * choices (login 401 never distinguishes unknown email, register 409 is
 * non-revealing, 429 keeps Retry-After seconds, transport/5xx fall back
 * to retryable generics) and prove the raw backend message is dropped.
 */
import { describe, expect, it } from "vitest";
import { ApiError, ApiNetworkError } from "@/lib/api/client";
import { mapAuthError } from "@/features/auth/auth-errors";

function apiError(
  status: number,
  code: string,
  message = "raw backend detail: user not found",
  retryAfterSeconds?: number,
): ApiError {
  return new ApiError({
    status,
    code: code as never,
    message,
    retryAfterSeconds,
  });
}

describe("mapAuthError", () => {
  it("maps login 401 to the generic credentials key without the raw message", () => {
    expect(mapAuthError(apiError(401, "INVALID_CREDENTIALS"), "login")).toEqual(
      { key: "invalidCredentials" },
    );
  });

  it("maps an unknown-email style 401 the same way (indistinguishable)", () => {
    expect(
      mapAuthError(apiError(401, "AUTHENTICATION_REQUIRED"), "login"),
    ).toEqual({ key: "invalidCredentials" });
  });

  it("maps register 409 to the non-revealing registration key", () => {
    expect(
      mapAuthError(apiError(409, "REGISTRATION_REJECTED"), "register"),
    ).toEqual({ key: "registrationRejected" });
    expect(mapAuthError(apiError(409, "CONFLICT"), "register")).toEqual({
      key: "registrationRejected",
    });
  });

  it("maps 429 to rateLimited and keeps Retry-After seconds", () => {
    expect(
      mapAuthError(apiError(429, "RATE_LIMITED", "slow down", 30), "login"),
    ).toEqual({
      key: "rateLimited",
      seconds: 30,
    });
    expect(mapAuthError(apiError(429, "RATE_LIMITED"), "register")).toEqual({
      key: "rateLimited",
      seconds: undefined,
    });
  });

  it("maps a business 401 to sessionExpired, never to credentials wording", () => {
    expect(
      mapAuthError(apiError(401, "AUTHENTICATION_REQUIRED"), "business"),
    ).toEqual({ key: "sessionExpired" });
    expect(
      mapAuthError(apiError(400, "VALIDATION_FAILED"), "business"),
    ).toEqual({
      key: "validation",
    });
  });

  it("maps validation, network and server failures to generic keys", () => {
    expect(
      mapAuthError(apiError(400, "VALIDATION_FAILED"), "register"),
    ).toEqual({
      key: "validation",
    });
    expect(
      mapAuthError(new ApiNetworkError(new Error("down")), "login"),
    ).toEqual({
      key: "network",
    });
    expect(mapAuthError(apiError(500, "INTERNAL_ERROR"), "login")).toEqual({
      key: "server",
    });
    expect(mapAuthError(apiError(503, "SERVICE_UNAVAILABLE"), "me")).toEqual({
      key: "server",
    });
    expect(mapAuthError(new Error("boom"), "login")).toEqual({ key: "server" });
  });
});
