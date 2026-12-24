/* Translation key (`TableAreas`) of a refused area write, or the fallback. */
import { ApiError } from "@/lib/api/client";

export function areaErrorKey<Fallback extends string>(
  error: unknown,
  fallback: Fallback,
) {
  if (!(error instanceof ApiError)) return fallback;
  if (error.code === "ACCESS_READ_ONLY") return "readOnly" as const;
  switch (error.status) {
    case 403:
      return "denied" as const;
    // Deleted on another device; the lists were already refetched.
    case 404:
      return "notFound" as const;
    // Only the order can conflict: an area was added or deleted meanwhile.
    case 409:
      return "orderChanged" as const;
    default:
      return fallback;
  }
}
