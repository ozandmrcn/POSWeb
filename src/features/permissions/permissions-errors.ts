/*
 * Permission error mapping in ONE place (Web PLAN 16.1).
 *
 * Components never show a backend `message`: it is raw English diagnostics.
 * This pure mapper turns any thrown error into a small union of message
 * keys; the components translate the key with next-intl. Branching is on
 * the stable backend `code` first, then the HTTP status, so an unknown
 * future code still lands on a safe generic message.
 *
 * `OUTSIDE_WORKING_HOURS` is the runtime guard code the backend emits when
 * a role with working-hours enforcement is used outside business hours. It
 * is mapped here and in `mapAuthError` so login and protected screens can
 * show the same translated message instead of a raw backend string.
 */
import { ApiError, ApiNetworkError } from "@/lib/api/client";

export type PermissionErrorKey =
  | "outsideWorkingHours"
  | "ownerOnly"
  | "notFound"
  | "conflict"
  | "validation"
  | "network"
  | "server";

export interface MappedPermissionError {
  key: PermissionErrorKey;
}

function isApiErrorLike(
  error: unknown,
): error is { status: number; code: string } {
  return (
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    "code" in error &&
    typeof (error as Record<string, unknown>).status === "number" &&
    typeof (error as Record<string, unknown>).code === "string"
  );
}

export function mapPermissionsError(error: unknown): MappedPermissionError {
  if (error instanceof ApiNetworkError) {
    return { key: "network" };
  }
  if (error instanceof ApiError || isApiErrorLike(error)) {
    const apiError = error as { status: number; code: string };
    if (apiError.code === "OUTSIDE_WORKING_HOURS") {
      return { key: "outsideWorkingHours" };
    }
    if (apiError.status === 403 || apiError.code === "FORBIDDEN") {
      return { key: "ownerOnly" };
    }
    if (apiError.status === 404 || apiError.code === "NOT_FOUND") {
      return { key: "notFound" };
    }
    if (apiError.status === 409 || apiError.code === "CONFLICT") {
      return { key: "conflict" };
    }
    if (apiError.status === 400 || apiError.code === "VALIDATION_FAILED") {
      return { key: "validation" };
    }
    return { key: "server" };
  }
  return { key: "server" };
}
