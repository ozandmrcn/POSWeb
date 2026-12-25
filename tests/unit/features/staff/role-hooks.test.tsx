// @vitest-environment jsdom
/*
 * Role management hook tests (Web PLAN 26.1). MSW exercises the real API
 * client path against the `/v1/roles` contract and verifies tenant-scoped
 * query keys, the create/update payloads and the delete request.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient } from "@/lib/api/client";
import { createQueryClient } from "@/lib/query/create-query-client";
import { SessionManager } from "@/lib/session/session";
import { staffKeys } from "@/features/staff/keys";
import {
  useCreateRole,
  useDeleteRole,
  useListRoles,
  useUpdateRole,
} from "@/features/staff/hooks/role-hooks";
import { server } from "../../api/server";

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

function createWrapper() {
  const queryClient = createQueryClient();
  return function TestWrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

const wrapper = createWrapper();

function options() {
  const manager = signedInManager();
  return {
    manager,
    client: createApiClient({
      baseUrl: "http://localhost:3000",
      getAccessToken: () => manager.getAccessToken(),
    }),
    businessId: BUSINESS_ID,
  };
}

describe("roles keys", () => {
  it("keeps the business slot in the roles key", () => {
    expect(staffKeys.roles(BUSINESS_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "staff",
      "roles",
    ]);
  });
});

describe("role hooks", () => {
  it("lists templates and custom roles", async () => {
    const { result } = renderHook(() => useListRoles(options()), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.builtInRoles.map((r) => r.role)).toEqual([
      "MANAGER",
      "CASHIER",
      "WAITER",
    ]);
    expect(result.current.data?.customRoles[0]?.name).toBe("Shift lead");
  });

  it("creates a role from a manager template", async () => {
    const { result } = renderHook(() => useCreateRole(options()), { wrapper });

    await waitFor(() => expect(result.current.isIdle).toBe(true));
    await act(async () => {
      await result.current.mutateAsync({
        name: "Shift lead",
        templateRole: "MANAGER",
        permissions: ["BILLS_READ"],
        enforceWorkingHours: false,
      });
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.name).toBe("Shift lead");
    expect(result.current.data?.templateRole).toBe("MANAGER");
  });

  it("updates a custom role's permissions", async () => {
    const { result } = renderHook(() => useUpdateRole(options()), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isIdle).toBe(true));
    await act(async () => {
      await result.current.mutateAsync({
        roleId: "role-custom-1",
        input: {
          name: "Shift lead",
          permissions: ["BILLS_READ", "BILLS_CLOSE"],
          enforceWorkingHours: true,
        },
      });
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.permissions).toEqual([
      "BILLS_READ",
      "BILLS_CLOSE",
    ]);
  });

  it("deletes a custom role", async () => {
    const { result } = renderHook(() => useDeleteRole(options()), {
      wrapper,
    });

    await waitFor(() => expect(result.current.isIdle).toBe(true));
    await act(async () => {
      await result.current.mutateAsync("role-custom-1");
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
  });
});
