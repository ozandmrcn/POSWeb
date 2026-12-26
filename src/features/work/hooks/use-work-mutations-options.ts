/* What "start" and "end" share: the key header and the refreshed status. */
import type { QueryClient } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { workKeys } from "../keys";
import type { WorkSession } from "../types";

export interface WorkActionOptions {
  businessId: string | null;
  client?: ApiClient;
  manager?: SessionManager;
}

export function workActionOptions(
  action: "start" | "end",
  queryClient: QueryClient,
  { businessId, client, manager = defaultSession }: WorkActionOptions,
) {
  return {
    mutationFn: (idempotencyKey: string) =>
      manager.withSessionRetry(
        () =>
          (client ?? createAuthenticatedClient(manager)).post<WorkSession>(
            `/v1/work-sessions/${action}`,
            undefined,
            { idempotencyKey },
          ),
        { method: "POST", idempotencyKey },
      ),
    // Also after a refusal: it means the status here is out of date.
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: workKeys.all(businessId) }),
  };
}
