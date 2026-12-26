/* Whether the business counts working time (owner reads and changes it). */
"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { workKeys } from "../keys";
import type { WorkSettings } from "../types";

interface Options {
  businessId: string | null;
  enabled?: boolean;
  client?: ApiClient;
  manager?: SessionManager;
}

export function useWorkSettings({
  businessId,
  enabled = true,
  client,
  manager = defaultSession,
}: Options) {
  return useQuery({
    queryKey: workKeys.settings(businessId),
    enabled: enabled && Boolean(businessId),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          (client ?? createAuthenticatedClient(manager)).get<WorkSettings>(
            "/v1/work-sessions/settings",
            { signal },
          ),
        { method: "GET" },
      ),
  });
}

export function useUpdateWorkSettings({
  businessId,
  client,
  manager = defaultSession,
}: Options) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (timeTrackingEnabled: boolean) =>
      manager.withSessionRetry(
        () =>
          (client ?? createAuthenticatedClient(manager)).patch<WorkSettings>(
            "/v1/work-sessions/settings",
            { timeTrackingEnabled },
          ),
        { method: "PATCH" },
      ),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: workKeys.all(businessId) }),
  });
}
