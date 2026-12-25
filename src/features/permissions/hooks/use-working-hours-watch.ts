/*
 * Tells whether the signed-in staff member is outside working hours, so the app
 * can say so instead of every screen failing on its own.
 *
 * Staff cannot read the schedule and the backend pushes nothing, but it refuses
 * every business request outside hours with `OUTSIDE_WORKING_HOURS` and sends
 * the schedule along. So a small read any role may make is asked again just
 * after each minute starts, and at once when another request is refused.
 */
"use client";

import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, type ApiClient } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";

export interface WorkingHoursSchedule {
  startTime?: string | null;
  endTime?: string | null;
}

export interface WorkingHoursState {
  outside: boolean;
  schedule: WorkingHoursSchedule | null;
}

interface Options {
  businessId: string | null;
  enabled: boolean;
  client?: ApiClient;
  manager?: SessionManager;
}

const KEY = "working-hours-watch";

function isOutsideHours(error: unknown): error is ApiError {
  return error instanceof ApiError && error.code === "OUTSIDE_WORKING_HOURS";
}

/** Just past the next minute, which is when a shift can end or start. */
export function msToNextMinute(now: number): number {
  return 60_000 - (now % 60_000) + 1_000;
}

export function useWorkingHoursWatch({
  businessId,
  enabled,
  client,
  manager = defaultSession,
}: Options) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["business", businessId, KEY],
    enabled: enabled && Boolean(businessId),
    // The refusal is an answer, not a failure: as data it stays on screen
    // while the next question is on its way.
    queryFn: async ({ signal }): Promise<WorkingHoursState> => {
      try {
        const api = client ?? createAuthenticatedClient(manager);
        await manager.withSessionRetry(
          () => api.get("/v1/permissions/catalog", { signal }),
          { method: "GET" },
        );
        return { outside: false, schedule: null };
      } catch (error) {
        if (!isOutsideHours(error)) throw error;
        return {
          outside: true,
          schedule: (error.details as WorkingHoursSchedule) ?? null,
        };
      }
    },
    retry: false,
    // Outside hours the backend refuses to renew the session. Once the token
    // is gone, asking again would sign the user out, so the screen just stays.
    refetchInterval: (current) =>
      current.state.data?.outside && !manager.getAccessToken()
        ? false
        : msToNextMinute(Date.now()),
  });

  const { refetch } = query;
  const outside = query.data?.outside ?? false;

  useEffect(() => {
    if (!enabled || !businessId || outside) return;
    const onError = (error: unknown) => {
      if (isOutsideHours(error)) void refetch({ cancelRefetch: false });
    };
    const stopQueries = queryClient.getQueryCache().subscribe((event) => {
      if (event.type === "updated" && event.action.type === "error") {
        onError(event.action.error);
      }
    });
    const stopMutations = queryClient.getMutationCache().subscribe((event) => {
      if (event.type === "updated" && event.action.type === "error") {
        onError(event.action.error);
      }
    });
    return () => {
      stopQueries();
      stopMutations();
    };
  }, [businessId, enabled, outside, queryClient, refetch]);

  return {
    outside,
    schedule: query.data?.schedule ?? null,
    checking: query.isFetching,
    check: () => void refetch(),
  };
}
