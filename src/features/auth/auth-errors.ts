/*
 * Auth error mapping in ONE place (Web PLAN 3.3).
 *
 * Forms never show a backend `message`: it is raw English diagnostics that
 * could reveal whether an email exists. This pure mapper turns any thrown
 * error into a small union of message keys (plus `seconds` for a 429 the
 * server told us to wait out); the form components translate the key with
 * next-intl. Branching is on the stable backend `code` first, then the HTTP
 * status, so an unknown future code still lands on a safe generic message.
 *
 * Deliberate generic choices: a login 401 is always "email or password is
 * incorrect" (never which field, never whether the account exists), and a
 * register 409 is always the non-revealing "registration could not be
 * completed" the backend itself returns for that conflict.
 */
import { ApiError, ApiNetworkError } from "@/lib/api/client";

export type AuthErrorContext =
  | "login"
  | "register"
  | "logout"
  | "me"
  | "business"
  | "forgot"
  | "reset"
  | "change";

export type AuthErrorKey =
  | "invalidCredentials"
  | "registrationRejected"
  | "rateLimited"
  | "validation"
  | "network"
  | "sessionExpired"
  | "featureDisabled"
  | "passwordResetInvalid"
  | "outsideWorkingHours"
  | "server";

export interface MappedAuthError {
  key: AuthErrorKey;
  /** Present only for `rateLimited` when the server sent `Retry-After`. */
  seconds?: number;
}

export function mapAuthError(
  error: unknown,
  context: AuthErrorContext,
): MappedAuthError {
  if (error instanceof ApiNetworkError) {
    return { key: "network" };
  }
  if (error instanceof ApiError) {
    if (error.code === "OUTSIDE_WORKING_HOURS") {
      return { key: "outsideWorkingHours" };
    }
    if (error.status === 429 || error.code === "RATE_LIMITED") {
      return { key: "rateLimited", seconds: error.retryAfterSeconds };
    }
    if (
      context === "forgot" &&
      (error.status === 503 || error.code === "FEATURE_DISABLED")
    ) {
      return { key: "featureDisabled" };
    }
    if (
      context === "reset" &&
      (error.status === 400 ||
        error.status === 401 ||
        error.code === "INVALID_PASSWORD_RESET")
    ) {
      return { key: "passwordResetInvalid" };
    }
    if (
      context === "register" &&
      (error.status === 409 ||
        error.code === "REGISTRATION_REJECTED" ||
        error.code === "CONFLICT")
    ) {
      return { key: "registrationRejected" };
    }
    if (
      (context === "login" || context === "register" || context === "change") &&
      (error.status === 401 ||
        error.code === "INVALID_CREDENTIALS" ||
        error.code === "AUTHENTICATION_REQUIRED")
    ) {
      return { key: "invalidCredentials" };
    }
    if (
      context === "business" &&
      (error.status === 401 || error.code === "AUTHENTICATION_REQUIRED")
    ) {
      // A business call has no credentials to blame: an expired/invalid
      // access token means the session is gone, so say exactly that.
      return { key: "sessionExpired" };
    }
    if (error.status === 400 || error.code === "VALIDATION_FAILED") {
      return { key: "validation" };
    }
    return { key: "server" };
  }
  return { key: "server" };
}
