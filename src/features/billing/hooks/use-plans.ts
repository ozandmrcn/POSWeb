/*
 * Reference read hook for `GET /v1/billing/plans` (Web PLAN 3.1, D7).
 *
 * This is the one hook written in item 3.1 to prove the pattern end to end:
 * a key factory that always carries the business slot, a typed queryFn on
 * the API client, and MSW coverage of that queryFn. The remaining endpoint
 * hooks land as PLAN sub-items 3.1b+ grouped by area. Components must use
 * hooks like this one instead of calling the client directly.
 */
"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import { apiClient, type ApiClient } from "@/lib/api/client";
import type { PlanListResponse } from "@/lib/api/types";
import { planKeys } from "../keys";

export function plansQueryOptions(
  client: ApiClient = apiClient,
  businessId: string | null = null,
) {
  return queryOptions({
    queryKey: planKeys.list(businessId),
    queryFn: ({ signal }) =>
      client.get<PlanListResponse>("/v1/billing/plans", {
        withAuth: false,
        signal,
      }),
  });
}

export function usePlans(businessId: string | null = null, client?: ApiClient) {
  return useQuery(plansQueryOptions(client, businessId));
}
