/* What the Google button says; a closed popup is not an error. */
import { ApiError } from "@/lib/api/client";
import { mapAuthError, type MappedAuthError } from "../auth-errors";

export type GoogleFailure =
  | { kind: "silent" }
  | { kind: "link" }
  | { kind: "own"; key: "popupBlocked" | "rejected" | "unavailable" }
  | { kind: "auth"; error: MappedAuthError };

export function googleFailure(error: unknown): GoogleFailure {
  const code = (error as { code?: unknown } | null)?.code;
  if (
    code === "auth/popup-closed-by-user" ||
    code === "auth/cancelled-popup-request"
  ) {
    return { kind: "silent" };
  }
  if (code === "auth/popup-blocked") {
    return { kind: "own", key: "popupBlocked" };
  }
  if (error instanceof ApiError) {
    if (error.code === "GOOGLE_LINK_REQUIRED") return { kind: "link" };
    if (error.code === "FEATURE_DISABLED" || error.status === 503) {
      return { kind: "own", key: "unavailable" };
    }
    if (error.status === 401 && error.code !== "OUTSIDE_WORKING_HOURS") {
      return { kind: "own", key: "rejected" };
    }
  }
  if (typeof code === "string" && code.startsWith("auth/")) {
    return { kind: "own", key: "rejected" };
  }
  return { kind: "auth", error: mapAuthError(error, "login") };
}
