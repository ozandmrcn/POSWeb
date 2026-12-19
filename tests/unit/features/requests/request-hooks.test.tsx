// @vitest-environment jsdom
/* MSW contract tests for table-request list, create and versioned actions. */
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient, type ApiClient } from "@/lib/api/client";
import { createQueryClient } from "@/lib/query/create-query-client";
import { SessionManager } from "@/lib/session/session";
import { useListTableRequests } from "@/features/requests/hooks/use-list-table-requests";
import { useCreateTableRequest } from "@/features/requests/hooks/use-create-table-request";
import { useAcceptTableRequest } from "@/features/requests/hooks/use-accept-table-request";
import { server } from "../../api/server";

const API_BASE = "http://localhost:3000";
const BUSINESS_ID = "business-1";

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function signedInManager() {
  const manager = new SessionManager({
    locks: null,
    channelFactory: null,
    refreshFn: async () => null,
    logoutFn: async () => undefined,
  });
  manager.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
  return manager;
}

function wrapper({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={createQueryClient()}>
      {children}
    </QueryClientProvider>
  );
}

function client(manager: SessionManager): ApiClient {
  return createApiClient({
    baseUrl: API_BASE,
    getAccessToken: () => manager.getAccessToken(),
  });
}

describe("table-request hooks", () => {
  it("lists requests with the backend status shape", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useListTableRequests({
          manager,
          client: client(manager),
          businessId: BUSINESS_ID,
        }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.data[0]).toMatchObject({
      id: "request-1",
      type: "SERVICE",
      status: "PENDING",
    });
  });

  it("creates a request and accepts it with one idempotency key", async () => {
    const manager = signedInManager();
    const { result: create } = renderHook(
      () =>
        useCreateTableRequest({
          manager,
          client: client(manager),
          businessId: BUSINESS_ID,
        }),
      { wrapper },
    );
    await act(async () => {
      await create.current.mutateAsync({
        input: { type: "SERVICE", tableId: "table-1", note: "Water, please" },
        idempotencyKey: "table-request-create-key-1",
      });
    });
    expect(create.current.data).toMatchObject({
      id: "request-created",
      status: "PENDING",
    });

    const { result: accept } = renderHook(
      () =>
        useAcceptTableRequest({
          manager,
          client: client(manager),
          businessId: BUSINESS_ID,
        }),
      { wrapper },
    );
    let accepted: unknown;
    await act(async () => {
      accepted = await accept.current.mutateAsync({
        requestId: "request-1",
        version: 1,
        idempotencyKey: "table-request-accept-key-1",
      });
    });
    expect(accepted).toMatchObject({
      id: "request-1",
      status: "ACCEPTED",
      version: 2,
    });
  });
});
