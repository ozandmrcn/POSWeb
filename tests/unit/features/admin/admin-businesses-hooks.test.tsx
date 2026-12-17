// @vitest-environment jsdom
/*
 * Admin business list & detail hook tests (Web PLAN 9.2).
 *
 * Verifies query key normalization (`adminKeys`), list reads with status
 * filters and cursor pagination through MSW, detail reads, disabled state
 * when businessId is missing, and 401/404 error handling.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createQueryClient } from "@/lib/query/create-query-client";
import {
  createAuthenticatedClient,
  SessionManager,
} from "@/lib/session/session";
import { adminKeys } from "@/features/admin/keys";
import { useAdminBusinesses } from "@/features/admin/hooks/use-admin-businesses";
import { useAdminBusiness } from "@/features/admin/hooks/use-admin-business";
import { useAdminCloseBusiness } from "@/features/admin/hooks/use-admin-close-business";
import { useAdminReopenBusiness } from "@/features/admin/hooks/use-admin-reopen-business";
import { useAdminCreateUser } from "@/features/admin/hooks/use-admin-create-user";
import { useAdminDeactivateUser } from "@/features/admin/hooks/use-admin-deactivate-user";
import { useAdminSubscriptionHistory } from "@/features/admin/hooks/use-admin-subscription-history";
import {
  useAdminGrantSubscription,
  useAdminCancelSubscription,
} from "@/features/admin/hooks/use-admin-subscription-mutations";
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

function makeAuthedManager(): SessionManager {
  const manager = new SessionManager({
    locks: null,
    channelFactory: null,
    refreshFn: async () => null,
  });
  manager.adoptTokens({ accessToken: "admin-token-1", expiresIn: 900 });
  return manager;
}

function makeSignedOutManager(): SessionManager {
  return new SessionManager({
    locks: null,
    channelFactory: null,
    refreshFn: async () => null,
  });
}

function createWrapper() {
  const queryClient = createQueryClient();
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

describe("adminKeys (9.2)", () => {
  it("normalizes optional list parameters to null", () => {
    expect(adminKeys.businesses()).toEqual([
      "admin",
      "businesses",
      null,
      null,
      null,
    ]);
    expect(
      adminKeys.businesses({ status: "ACTIVE", cursor: "c1", limit: 20 }),
    ).toEqual(["admin", "businesses", "ACTIVE", "c1", 20]);
    expect(adminKeys.businessDetail("biz-1")).toEqual([
      "admin",
      "businesses",
      "detail",
      "biz-1",
    ]);
  });
});

describe("useAdminBusinesses", () => {
  it("fetches paginated businesses and supports cursor + status filter", async () => {
    const manager = makeAuthedManager();
    const client = createAuthenticatedClient(manager);

    const page1 = renderHook(() => useAdminBusinesses({ client, manager }), {
      wrapper: createWrapper(),
    });

    await waitFor(() => expect(page1.result.current.isSuccess).toBe(true));
    expect(page1.result.current.data?.data).toHaveLength(2);
    expect(page1.result.current.data?.meta).toEqual({
      nextCursor: "cursor-page-2",
      hasMore: true,
    });

    const page2 = renderHook(
      () =>
        useAdminBusinesses({
          client,
          manager,
          cursor: "cursor-page-2",
        }),
      { wrapper: createWrapper() },
    );

    await waitFor(() => expect(page2.result.current.isSuccess).toBe(true));
    expect(page2.result.current.data?.data).toHaveLength(1);
    expect(page2.result.current.data?.data[0]?.businessName).toBe(
      "Closed Bistro",
    );
    expect(page2.result.current.data?.meta.hasMore).toBe(false);

    const filtered = renderHook(
      () =>
        useAdminBusinesses({
          client,
          manager,
          status: "PENDING_PAYMENT",
        }),
      { wrapper: createWrapper() },
    );

    await waitFor(() => expect(filtered.result.current.isSuccess).toBe(true));
    expect(filtered.result.current.data?.data).toHaveLength(1);
    expect(filtered.result.current.data?.data[0]?.businessId).toBe("biz-2");
  });

  it("rejects with 401 when signed out", async () => {
    const manager = makeSignedOutManager();
    const client = createAuthenticatedClient(manager);

    const { result } = renderHook(
      () => useAdminBusinesses({ client, manager }),
      { wrapper: createWrapper() },
    );

    await waitFor(() => expect(result.current.isError).toBe(true), {
      timeout: 3000,
    });
    expect(result.current.error).toMatchObject({ status: 401 });
  });
});

describe("useAdminBusiness", () => {
  it("fetches business detail with members and status", async () => {
    const manager = makeAuthedManager();
    const client = createAuthenticatedClient(manager);

    const { result } = renderHook(
      () => useAdminBusiness("biz-1", { client, manager }),
      { wrapper: createWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.businessName).toBe("Cafe Mavi");
    expect(result.current.data?.members).toHaveLength(2);
  });

  it("stays disabled when businessId is empty", () => {
    const manager = makeAuthedManager();
    const client = createAuthenticatedClient(manager);

    const { result } = renderHook(
      () => useAdminBusiness(null, { client, manager }),
      { wrapper: createWrapper() },
    );

    expect(result.current.fetchStatus).toBe("idle");
  });

  it("rejects with 404 for unknown business", async () => {
    const manager = makeAuthedManager();
    const client = createAuthenticatedClient(manager);

    const { result } = renderHook(
      () => useAdminBusiness("business-unknown", { client, manager }),
      { wrapper: createWrapper() },
    );

    await waitFor(() => expect(result.current.isError).toBe(true), {
      timeout: 3000,
    });
    expect(result.current.error).toMatchObject({ status: 404 });
  });
});

describe("admin business lifecycle mutations (9.3)", () => {
  it("closes a business with the audited reason", async () => {
    const manager = makeAuthedManager();
    const client = createAuthenticatedClient(manager);
    const { result } = renderHook(
      () => useAdminCloseBusiness({ client, manager }),
      {
        wrapper: createWrapper(),
      },
    );

    result.current.mutate({ businessId: "biz-1", reason: "Compliance review" });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.closedAt).toBe("2026-12-18T10:30:00.000Z");
  });

  it("reopens a business with the audited reason", async () => {
    const manager = makeAuthedManager();
    const client = createAuthenticatedClient(manager);
    const { result } = renderHook(
      () => useAdminReopenBusiness({ client, manager }),
      {
        wrapper: createWrapper(),
      },
    );

    result.current.mutate({ businessId: "biz-3", reason: "Review completed" });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.closedAt).toBeNull();
    expect(result.current.data?.status).toBe("ACTIVE");
  });
});

describe("admin subscription administration (9.4)", () => {
  it("loads cursor-paginated history", async () => {
    const manager = makeAuthedManager();
    const client = createAuthenticatedClient(manager);
    const { result } = renderHook(
      () => useAdminSubscriptionHistory("biz-1", { client, manager }),
      { wrapper: createWrapper() },
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.data[0]?.status).toBe("ACTIVE");
    expect(result.current.data?.meta.nextCursor).toBe("history-page-2");
  });

  it("sends grant and cancel requests through the admin session", async () => {
    const manager = makeAuthedManager();
    const client = createAuthenticatedClient(manager);
    const grant = renderHook(
      () => useAdminGrantSubscription({ client, manager }),
      { wrapper: createWrapper() },
    );
    grant.result.current.mutate({
      businessId: "biz-1",
      durationDays: 30,
      reason: "Support credit",
      replace: false,
    });
    await waitFor(() => expect(grant.result.current.isSuccess).toBe(true));
    expect(grant.result.current.data?.source).toBe("MANUAL");

    const cancel = renderHook(
      () => useAdminCancelSubscription({ client, manager }),
      { wrapper: createWrapper() },
    );
    cancel.result.current.mutate({
      businessId: "biz-1",
      reason: "End of support",
    });
    await waitFor(() => expect(cancel.result.current.isSuccess).toBe(true));
    expect(cancel.result.current.data?.status).toBe("CANCELLED");
  });
});

describe("admin user administration (9.5)", () => {
  it("returns the one-time password from user creation", async () => {
    const manager = makeAuthedManager();
    const client = createAuthenticatedClient(manager);
    const { result } = renderHook(
      () => useAdminCreateUser({ client, manager }),
      {
        wrapper: createWrapper(),
      },
    );
    result.current.mutate({
      businessId: "biz-1",
      name: "New Cashier",
      email: "cashier@example.com",
      role: "CASHIER",
      reason: "Staffing change",
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.temporaryPassword).toBe("Temp-Only-123!");
  });

  it("deactivates a user with an audited reason", async () => {
    const manager = makeAuthedManager();
    const client = createAuthenticatedClient(manager);
    const { result } = renderHook(
      () => useAdminDeactivateUser({ client, manager }),
      {
        wrapper: createWrapper(),
      },
    );
    result.current.mutate({
      businessId: "biz-1",
      userId: "u-2",
      reason: "Left business",
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
  });
});
