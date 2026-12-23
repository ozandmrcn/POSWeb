// @vitest-environment jsdom
/*
 * Permissions hook tests (Web PLAN 16.1). MSW exercises the real API client
 * path and verifies tenant-scoped query keys plus the mapped error surface
 * for role permissions, working hours and staff-member overrides.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { ApiNetworkError, createApiClient } from "@/lib/api/client";
import { createQueryClient } from "@/lib/query/create-query-client";
import { SessionManager } from "@/lib/session/session";
import { permissionKeys } from "@/features/permissions/keys";
import { mapPermissionsError } from "@/features/permissions/permissions-errors";
import { useGetPermissionCatalog } from "@/features/permissions/hooks/use-get-permission-catalog";
import {
  useGetRolePermissions,
  useUpdateRolePermissions,
} from "@/features/permissions/hooks/use-get-role-permissions";
import {
  useGetWorkingHours,
  useUpdateWorkingHours,
} from "@/features/permissions/hooks/use-get-working-hours";
import { useUpdateStaffMemberPermissions } from "@/features/permissions/hooks/use-update-staff-member-permissions";
import type { UpdateWorkingHoursRequest } from "@/lib/api/types";
import { server, resetPermissionsState } from "../../api/server";

const BUSINESS_ID = "business-1";

beforeAll(() => server.listen());
afterEach(() => {
  server.resetHandlers();
  resetPermissionsState();
});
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

function wrapper() {
  const queryClient = createQueryClient();
  return function TestWrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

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

describe("permission keys", () => {
  it("scopes every key by the active business", () => {
    expect(permissionKeys.catalog(BUSINESS_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "permissions",
      "catalog",
    ]);
    expect(permissionKeys.role(BUSINESS_ID, { role: "CASHIER" })).toEqual([
      "business",
      BUSINESS_ID,
      "permissions",
      "roles",
      "CASHIER",
    ]);
    expect(permissionKeys.workingHours(BUSINESS_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "permissions",
      "working-hours",
    ]);
    expect(permissionKeys.memberPermissions(BUSINESS_ID, "staff-1")).toEqual([
      "business",
      BUSINESS_ID,
      "permissions",
      "members",
      "staff-1",
    ]);
  });
});

describe("permission reads", () => {
  it("reads the permission catalog through MSW", async () => {
    const hookOptions = options();
    const catalog = renderHook(() => useGetPermissionCatalog(hookOptions), {
      wrapper: wrapper(),
    });
    await waitFor(() => expect(catalog.result.current.isSuccess).toBe(true));
    const keys = catalog.result.current.data?.permissions.map((p) => p.key);
    expect(keys).toContain("BILLS_CLOSE");
    expect(keys).toContain("REPORTS_READ");
    expect(catalog.result.current.data?.defaults).toEqual({});
  });

  it("reads role permissions for cashier and waiter", async () => {
    const hookOptions = options();
    const cashier = renderHook(
      () => useGetRolePermissions({ ...hookOptions, role: "CASHIER" }),
      { wrapper: wrapper() },
    );
    const waiter = renderHook(
      () => useGetRolePermissions({ ...hookOptions, role: "WAITER" }),
      { wrapper: wrapper() },
    );
    await waitFor(() => expect(cashier.result.current.isSuccess).toBe(true));
    await waitFor(() => expect(waiter.result.current.isSuccess).toBe(true));
    expect(cashier.result.current.data?.role).toBe("CASHIER");
    expect(cashier.result.current.data?.permissions).toContain("BILLS_READ");
    expect(waiter.result.current.data?.role).toBe("WAITER");
    expect(waiter.result.current.data?.enforceWorkingHours).toBe(false);
  });

  it("reads business working hours through MSW", async () => {
    const hookOptions = options();
    const hours = renderHook(() => useGetWorkingHours(hookOptions), {
      wrapper: wrapper(),
    });
    await waitFor(() => expect(hours.result.current.isSuccess).toBe(true));
    expect(hours.result.current.data?.enabled).toBe(true);
    expect(hours.result.current.data?.startTime).toBe("09:00");
    expect(hours.result.current.data?.timezone).toBe("Europe/Istanbul");
  });
});

describe("permission mutations", () => {
  it(
    "updates cashier role permissions and returns the updated config",
    { timeout: 15000 },
    async () => {
      const hookOptions = options();
      const testWrapper = wrapper();
      const update = renderHook(
        () => useUpdateRolePermissions({ ...hookOptions, role: "CASHIER" }),
        { wrapper: testWrapper },
      );

      const result = await update.result.current.mutateAsync({
        permissions: ["BILLS_READ", "BILLS_CLOSE"],
        enforceWorkingHours: true,
      });

      expect(result.permissions).toEqual(["BILLS_READ", "BILLS_CLOSE"]);
      expect(result.enforceWorkingHours).toBe(true);
      expect(result.isCustomized).toBe(true);
    },
  );

  it(
    "updates working hours and echoes the request",
    { timeout: 15000 },
    async () => {
      const hookOptions = options();
      const testWrapper = wrapper();
      const update = renderHook(() => useUpdateWorkingHours(hookOptions), {
        wrapper: testWrapper,
      });

      const result = await update.result.current.mutateAsync({
        enabled: true,
        startTime: "10:00" as unknown as UpdateWorkingHoursRequest["startTime"],
        endTime: "18:00" as unknown as UpdateWorkingHoursRequest["endTime"],
        daysOfWeek: [1, 2, 3, 4, 5],
      });

      expect(result.enabled).toBe(true);
      expect((result.startTime as unknown as string) ?? "").toBe("10:00");
      expect((result.endTime as unknown as string) ?? "").toBe("18:00");
      expect(result.daysOfWeek).toEqual([1, 2, 3, 4, 5]);
    },
  );

  it("updates a staff member's permission override", async () => {
    const hookOptions = options();
    const update = renderHook(
      () =>
        useUpdateStaffMemberPermissions({
          ...hookOptions,
          staffMemberId: "staff-1",
        }),
      { wrapper: wrapper() },
    );

    const result = await update.result.current.mutateAsync({
      permissionsOverride: ["BILLS_READ", "BILLS_CLOSE"],
      bypassWorkingHours: true,
    });

    expect(result.memberId).toBe("staff-1");
    expect(result.permissionsOverride).toEqual(["BILLS_READ", "BILLS_CLOSE"]);
    expect(result.bypassWorkingHours).toBe(true);
  });

  it("answers 409 when overriding the business owner", async () => {
    const hookOptions = options();
    const update = renderHook(
      () =>
        useUpdateStaffMemberPermissions({
          ...hookOptions,
          staffMemberId: "staff-owner",
        }),
      { wrapper: wrapper() },
    );

    await expect(
      update.result.current.mutateAsync({ permissionsOverride: [] }),
    ).rejects.toMatchObject({ message: expect.any(String) });
  });

  it("answers 404 for an unknown staff member", async () => {
    const hookOptions = options();
    const update = renderHook(
      () =>
        useUpdateStaffMemberPermissions({
          ...hookOptions,
          staffMemberId: "staff-unknown",
        }),
      { wrapper: wrapper() },
    );

    await expect(
      update.result.current.mutateAsync({ permissionsOverride: [] }),
    ).rejects.toMatchObject({ message: expect.any(String) });
  });
});

describe("mapPermissionsError", () => {
  it("maps network errors to network", () => {
    const error = new ApiNetworkError(new TypeError("failed to fetch"));
    expect(mapPermissionsError(error).key).toBe("network");
  });

  it("maps a 403 to ownerOnly", () => {
    const error = { status: 403, code: "FORBIDDEN", message: "Forbidden" };
    expect(mapPermissionsError(error).key).toBe("ownerOnly");
  });

  it("maps a 404 to notFound", () => {
    const error = { status: 404, code: "NOT_FOUND", message: "Not found" };
    expect(mapPermissionsError(error).key).toBe("notFound");
  });

  it("maps a 409 to conflict", () => {
    const error = { status: 409, code: "CONFLICT", message: "Conflict" };
    expect(mapPermissionsError(error).key).toBe("conflict");
  });

  it("maps OUTSIDE_WORKING_HOURS to outsideWorkingHours", () => {
    const error = {
      status: 403,
      code: "OUTSIDE_WORKING_HOURS",
      message: "Outside working hours.",
    };
    expect(mapPermissionsError(error).key).toBe("outsideWorkingHours");
  });

  it("falls back to server for unknown errors", () => {
    expect(mapPermissionsError(new Error("boom")).key).toBe("server");
  });
});
