/*
 * QueryClient factory for decision D7 (Web PLAN 3.1). A new client is
 * created per provider mount (see `QueryProvider`), never as a module-level
 * singleton, so requests, tests and business switches cannot share server
 * cache by accident. Mutations do not auto-retry: a failed payment or bill
 * intent must be retried by the user with the same `Idempotency-Key`, not
 * silently re-sent by the cache layer.
 */
import { QueryClient } from "@tanstack/react-query";

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: 1,
      },
      mutations: {
        retry: false,
      },
    },
  });
}
