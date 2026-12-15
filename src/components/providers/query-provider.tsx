"use client";

/*
 * TanStack Query provider for decision D7 (Web PLAN 3.1). The client is
 * created once per provider mount with `useState`, which keeps one cache
 * per app tree and makes remounts (business switch, sign-out) start from
 * an empty cache instead of leaking another tenant's server data. This
 * provider is not mounted by any layout in item 3.1; screens adopt it with
 * their first real hooks so marketing pages do not ship the query runtime.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { createQueryClient } from "@/lib/query/create-query-client";

export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(createQueryClient);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
