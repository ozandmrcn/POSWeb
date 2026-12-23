/*
 * Keeps one lost request replayable. When a response never arrives, the write
 * may or may not have happened. The backend compares the idempotency key with
 * the whole request including `If-Match`, so the retry must send the same key
 * with the same version: it then answers the first result instead of repeating
 * the write or reporting a conflict.
 */
import { ApiError, createIdempotencyKey } from "./client";

interface UnknownAttempt {
  signature: string;
  idempotencyKey: string;
  version?: number;
}

export type ReplayGuard = <T>(
  /** Identifies the user intent; the same intent must give the same text. */
  signature: string,
  version: number | undefined,
  send: (idempotencyKey: string, version: number | undefined) => Promise<T>,
) => Promise<T>;

export function createReplayGuard(): ReplayGuard {
  let unknown: UnknownAttempt | null = null;
  return async (signature, version, send) => {
    const current: UnknownAttempt =
      unknown?.signature === signature
        ? unknown
        : { signature, idempotencyKey: createIdempotencyKey(), version };
    unknown = current;
    try {
      const result = await send(current.idempotencyKey, current.version);
      unknown = null;
      return result;
    } catch (error) {
      // A 4xx is a definite answer; anything else may have been applied.
      if (
        error instanceof ApiError &&
        error.status >= 400 &&
        error.status < 500
      )
        unknown = null;
      throw error;
    }
  };
}
