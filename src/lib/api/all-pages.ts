/*
 * Reads a cursor-paginated list to its end. Screens that show or choose from
 * "everything" (the floor, its table pickers) must not stop at one page: a
 * missing table cannot be tapped, and a missing bill makes a table look free.
 *
 * The answer keeps the shape of one page, so caches that patch `data` (the
 * realtime bill updates) treat a complete list like any other. A failing page
 * rejects the whole read: a partial floor would look like a complete one.
 */
import type { ListResponse } from "./types";

/** `limit` of a list hook that reads every page instead of one. */
export const ALL_PAGES = "all";

/** Largest page the list endpoints accept; it keeps the requests few. */
const PAGE_LIMIT = 200;

export async function fetchAllPages<T>(
  fetchPage: (page: {
    limit: number;
    cursor?: string;
  }) => Promise<ListResponse<T>>,
): Promise<ListResponse<T>> {
  const data: T[] = [];
  let cursor: string | undefined;
  do {
    const page = await fetchPage({ limit: PAGE_LIMIT, cursor });
    data.push(...page.data);
    cursor = page.meta.hasMore
      ? (page.meta.nextCursor ?? undefined)
      : undefined;
  } while (cursor);
  return { data, meta: { nextCursor: null, hasMore: false } };
}
