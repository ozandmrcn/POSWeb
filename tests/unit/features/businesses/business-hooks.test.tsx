// @vitest-environment jsdom
/*
 * Business hook tests (Web PLAN 3.1c/3.4). Rendered with Testing Library
 * + MSW (tests/unit/api/handlers.ts): create and switch go through the
 * same-origin handler mocks (Authorization forwarded, stripped token
 * body adopted into the session, tenant cache reset), list/detail/
 * rename run against the backend mocks with the session-authenticated
 * client. The switch reset test seeds a previous-tenant `me` entry and
 * pins that it is gone after switching.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient, type ApiClient } from "@/lib/api/client";
import { authKeys } from "@/features/auth/keys";
import { businessKeys } from "@/features/businesses/keys";
import { useCreateBusiness } from "@/features/businesses/hooks/use-create-business";
import { useGetBusiness } from "@/features/businesses/hooks/use-get-business";
import { useListBusinesses } from "@/features/businesses/hooks/use-list-businesses";
import { useSwitchBusiness } from "@/features/businesses/hooks/use-switch-business";
import { useUpdateBusiness } from "@/features/businesses/hooks/use-update-business";
import { createQueryClient } from "@/lib/query/create-query-client";
import { SessionManager } from "@/lib/session/session";
import { server } from "../../api/server";

const API_BASE = "http://localhost:3000";

beforeAll(() => {
  server.listen();
});

afterEach(() => {
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});

function makeManager() {
  return new SessionManager({
    locks: null,
    channelFactory: null,
    refreshFn: async () => null,
    logoutFn: async () => undefined,
  });
}

function makeWrapper(queryClient = createQueryClient()) {
  return function wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

function authenticatedClient(manager: SessionManager): ApiClient {
  return createApiClient({
    baseUrl: API_BASE,
    getAccessToken: () => manager.getAccessToken(),
  });
}

describe("businessKeys", () => {
  it("stays under the tenant prefix so resets clear business entries", () => {
    expect(businessKeys.list(null)).toEqual([
      "business",
      null,
      "businesses",
      "list",
    ]);
    expect(businessKeys.detail("business-1", "business-2")).toEqual([
      "business",
      "business-1",
      "businesses",
      "detail",
      "business-2",
    ]);
    expect(businessKeys.list(null)[0]).toBe(authKeys.me(null)[0]);
  });
});

describe("useCreateBusiness", () => {
  it("forwards the current token, adopts the fresh pair and exposes no refresh token", async () => {
    const manager = makeManager();
    manager.adoptTokens({ accessToken: "claimless-access", expiresIn: 900 });
    const { result } = renderHook(
      () =>
        useCreateBusiness({ client: authenticatedClient(manager), manager }),
      { wrapper: makeWrapper() },
    );

    let body: unknown;
    await act(async () => {
      body = await result.current.mutateAsync({ name: "Cafe Yesil" });
    });

    expect(body).toMatchObject({
      accessToken: "access-biz-1",
      activeBusinessId: "business-1",
    });
    expect(body).not.toHaveProperty("refreshToken");
    expect(manager.getAccessToken()).toBe("access-biz-1");
  });

  it("rejects with 401 when no access token is forwarded", async () => {
    const manager = makeManager();
    const { result } = renderHook(
      () =>
        useCreateBusiness({ client: authenticatedClient(manager), manager }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({ name: "Cafe Yesil" }),
      ).rejects.toMatchObject({ status: 401 });
    });
    expect(manager.getAccessToken()).toBeNull();
  });
});

describe("useSwitchBusiness", () => {
  it("adopts the switched tokens and resets tenant-scoped cache entries", async () => {
    const manager = makeManager();
    manager.adoptTokens({ accessToken: "access-biz-1", expiresIn: 900 });
    const queryClient = createQueryClient();
    const previousMeKey = authKeys.me("business-1");
    queryClient.setQueryData(previousMeKey, { userId: "user-1" });
    queryClient.setQueryData(businessKeys.list("business-1"), {
      data: [],
      meta: { nextCursor: null, hasMore: false },
    });

    const { result } = renderHook(
      () =>
        useSwitchBusiness({ client: authenticatedClient(manager), manager }),
      { wrapper: makeWrapper(queryClient) },
    );

    await act(async () => {
      await result.current.mutateAsync({ businessId: "business-2" });
    });

    expect(manager.getAccessToken()).toBe("access-biz-2");
    expect(queryClient.getQueryData(previousMeKey)).toBeUndefined();
    expect(
      queryClient.getQueryData(businessKeys.list("business-1")),
    ).toBeUndefined();
  });
});

describe("useListBusinesses", () => {
  it("returns the account businesses", async () => {
    const manager = makeManager();
    manager.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
    const { result } = renderHook(
      () =>
        useListBusinesses({ client: authenticatedClient(manager), manager }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.data).toHaveLength(2);
    expect(result.current.data?.data[0].businessName).toBe("Cafe Yesil");
    expect(result.current.data?.meta.hasMore).toBe(false);
  });
});

describe("useGetBusiness", () => {
  it("returns the owned business view", async () => {
    const manager = makeManager();
    manager.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
    const { result } = renderHook(
      () =>
        useGetBusiness("business-1", {
          client: authenticatedClient(manager),
          manager,
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toMatchObject({
      businessId: "business-1",
      accessLevel: "NONE",
      closed: false,
    });
  });

  it("stays disabled without a business id", () => {
    const manager = makeManager();
    const { result } = renderHook(() => useGetBusiness(null, { manager }), {
      wrapper: makeWrapper(),
    });
    expect(result.current.fetchStatus).toBe("idle");
  });
});

describe("useUpdateBusiness", () => {
  it("patches the name and returns the owned view", async () => {
    const manager = makeManager();
    manager.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
    const { result } = renderHook(
      () =>
        useUpdateBusiness({ client: authenticatedClient(manager), manager }),
      { wrapper: makeWrapper() },
    );

    let data: unknown;
    await act(async () => {
      data = await result.current.mutateAsync({
        businessId: "business-1",
        input: { name: "Cafe Yeni" },
      });
    });
    expect(data).toMatchObject({ businessName: "Cafe Yeni" });
  });
});
