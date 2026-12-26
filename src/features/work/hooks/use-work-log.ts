/*
 * Work sessions, newest first: one's own, or everyone's with `SHIFTS_READ`,
 * and the totals per member of a date range.
 */
"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { workKeys } from "../keys";
import type { WorkLogEntry, WorkPage, WorkTotals } from "../types";

interface Options {
  businessId: string | null;
  enabled?: boolean;
  client?: ApiClient;
  manager?: SessionManager;
  from?: string;
  to?: string;
  staffMemberId?: string;
}

/** `own` reads the caller's log, otherwise everyone's. */
export function useWorkLog({
  own,
  businessId,
  enabled = true,
  client,
  manager = defaultSession,
  from = "",
  to = "",
  staffMemberId = "",
}: Options & { own: boolean }) {
  return useInfiniteQuery({
    queryKey: own
      ? workKeys.ownLog(businessId, from, to)
      : workKeys.log(businessId, from, to, staffMemberId),
    enabled: enabled && Boolean(businessId),
    queryFn: ({ pageParam, signal }) =>
      manager.withSessionRetry(
        () =>
          (client ?? createAuthenticatedClient(manager)).get<
            WorkPage<WorkLogEntry>
          >(own ? "/v1/work-sessions/me/log" : "/v1/work-sessions", {
            query: {
              from: from || undefined,
              to: to || undefined,
              staffMemberId: own ? undefined : staffMemberId || undefined,
              limit: 30,
              cursor: pageParam,
            },
            signal,
          }),
        { method: "GET" },
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) =>
      last.meta.hasMore ? (last.meta.nextCursor ?? undefined) : undefined,
    select: (result) => result.pages.flatMap((page) => page.data),
  });
}

export function useWorkTotals({
  businessId,
  enabled = true,
  client,
  manager = defaultSession,
  from = "",
  to = "",
}: Options) {
  return useQuery({
    queryKey: workKeys.totals(businessId, from, to),
    enabled: enabled && Boolean(businessId && from && to),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          (client ?? createAuthenticatedClient(manager)).get<WorkTotals>(
            "/v1/work-sessions/totals",
            { query: { from, to }, signal },
          ),
        { method: "GET" },
      ),
  });
}
