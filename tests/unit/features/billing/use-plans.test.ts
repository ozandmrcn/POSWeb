/*
 * Tests for the QueryClient factory, the plan key factory and the
 * reference plans queryFn (Web PLAN 3.1). Render-based hook tests would
 * need a DOM renderer that is not installed; they stay "needs approval".
 * The queryFn, keys and client defaults are the logic the hook delegates
 * to, so they are tested here without rendering React.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient } from "@/lib/api/client";
import { createQueryClient } from "@/lib/query/create-query-client";
import { planKeys } from "@/features/billing/keys";
import { plansQueryOptions } from "@/features/billing/hooks/use-plans";
import { server } from "../../api/server";

beforeAll(() => {
  server.listen();
});

afterEach(() => {
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});

describe("createQueryClient", () => {
  it("creates a distinct client per call with mutations not auto-retried", () => {
    const first = createQueryClient();
    const second = createQueryClient();

    expect(first).not.toBe(second);
    expect(first.getDefaultOptions().mutations?.retry).toBe(false);
    expect(first.getDefaultOptions().queries?.staleTime).toBe(30_000);
  });
});

describe("planKeys", () => {
  it("always includes the business slot in the list key", () => {
    expect(planKeys.list("business-1")).toEqual([
      "business",
      "business-1",
      "billing",
      "plans",
      "list",
    ]);
    expect(planKeys.list(null)).toEqual([
      "business",
      null,
      "billing",
      "plans",
      "list",
    ]);
  });
});

describe("plansQueryOptions", () => {
  it("uses the factory key and fetches plans through MSW", async () => {
    const client = createApiClient({ baseUrl: "http://localhost:3000" });
    const options = plansQueryOptions(client, "business-1");

    expect(options.queryKey).toEqual(planKeys.list("business-1"));

    expect(options.queryFn).toBeDefined();
    const result = await options.queryFn!({ signal: undefined } as never);
    expect(result.data[0]?.code).toBe("cafe-monthly");
    expect(result.meta.hasMore).toBe(false);
  });
});
