import { ApiError } from "@/lib/api/client";

/**
 * Query `retry` for reads a permission or a changed state can refuse: one more
 * try for a lost connection or a 5xx, none for a 4xx, which is an answer.
 */
export function retryUnlessRefused(failures: number, error: Error): boolean {
  const refused =
    error instanceof ApiError && error.status >= 400 && error.status < 500;
  return !refused && failures < 1;
}
