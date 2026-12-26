/*
 * Tells whether the business screens are open to the signed-in staff member:
 * outside working hours, or before "Start work" when the business counts time.
 *
 * `/v1/work-sessions/me` answers both in one call and works while blocked. The
 * schedule only travels with a refusal, so it is read from one when needed.
 * The answer is asked again just after each minute, and at once when any
 * other request is refused for one of these two reasons.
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
import { workKeys } from "../keys";
import type { WorkingHoursSchedule, WorkStatus } from "../types";

interface Options {
  businessId: string | null;
  enabled: boolean;
  client?: ApiClient;
  manager?: SessionManager;
}

export type WorkGate = WorkStatus & { schedule: WorkingHoursSchedule | null };

export function isWorkRefusal(error: unknown): error is ApiError {
  return (
    error instanceof ApiError &&
    (error.code === "OUTSIDE_WORKING_HOURS" ||
      error.code === "SHIFT_NOT_STARTED")
  );
}

/** Just past the next minute, which is when a shift can end or start. */
export function msToNextMinute(now: number): number {
  return 60_000 - (now % 60_000) + 1_000;
}

export function useWorkStatus({
  businessId,
  enabled,
  client,
  manager = defaultSession,
}: Options) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: workKeys.status(businessId),
    enabled: enabled && Boolean(businessId),
    queryFn: async ({ signal }): Promise<WorkGate> => {
      const api = client ?? createAuthenticatedClient(manager);
      const read = <T>(path: string) =>
        manager.withSessionRetry(() => api.get<T>(path, { signal }), {
          method: "GET",
        });
      const status = await read<WorkStatus>("/v1/work-sessions/me");
      let schedule: WorkingHoursSchedule | null = null;
      if (status.outsideWorkingHours) {
        try {
          await read("/v1/permissions/catalog");
        } catch (error) {
          if (!isWorkRefusal(error)) throw error;
          schedule = (error.details as WorkingHoursSchedule) ?? null;
        }
      }
      return { ...status, schedule };
    },
    retry: false,
    // A prerender has no clock to read (Cache Components fails the build).
    refetchInterval: () =>
      typeof window === "undefined" ? false : msToNextMinute(Date.now()),
  });

  const { refetch } = query;
  const outside = query.data?.outsideWorkingHours ?? false;
  const shiftNotStarted = query.data?.shiftNotStarted ?? false;
  const blocked = outside || shiftNotStarted;

  useEffect(() => {
    if (!enabled || !businessId || blocked) return;
    const onError = (error: unknown) => {
      if (isWorkRefusal(error)) void refetch({ cancelRefetch: false });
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
  }, [blocked, businessId, enabled, queryClient, refetch]);

  return {
    status: query.data ?? null,
    outside,
    shiftNotStarted,
    schedule: query.data?.schedule ?? null,
    checking: query.isFetching,
    check: () => void refetch(),
  };
}
