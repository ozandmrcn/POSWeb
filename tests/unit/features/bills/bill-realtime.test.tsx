// @vitest-environment jsdom
/*
 * Realtime bill synchronization tests (Web PLAN 5.4).
 *
 * Covers TanStack Query cache reconciliation for `bill.updated`
 * (including version guards and `previousTableId` on table moves) plus
 * the `/ws` Socket.IO lifecycle: auth handshake payload, claim-less skip,
 * token refresh on server disconnect, and cleanup on unmount/switch.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { notificationKeys } from "@/features/notifications/keys";
import type { Bill, ListResponse } from "@/lib/api/types";
import { billKeys } from "@/features/bills/keys";
import { tableKeys } from "@/features/tables/keys";
import { useBillRealtime } from "@/features/bills/hooks/use-bill-realtime";
import {
  connectBillRealtime,
  reconcileBillUpdated,
  type RealtimeSocket,
  type SocketFactory,
} from "@/features/bills/realtime";
import { getRealtimeStatus } from "@/features/bills/realtime-status";
import { createQueryClient } from "@/lib/query/create-query-client";
import { SessionManager } from "@/lib/session/session";

const BUSINESS_ID = "business-1";

function makeBill(overrides: Partial<Bill> = {}): Bill {
  return {
    id: "bill-1",
    // The backend OpenAPI schema declares tableId as `type: object`, which
    // generates `Record<string, never> | null`. At runtime tableId is a
    // string id; cast test fixtures until the backend schema is fixed.
    tableId: "table-1" as unknown as Bill["tableId"],
    // The backend OpenAPI schema declares label as `type: object`, which
    // generates `Record<string, never> | null`. At runtime label is a
    // string; null satisfies the generated type for test fixtures.
    label: null,
    // The backend OpenAPI schema declares openedOccurredAt as `type: object`,
    // which generates `Record<string, never> | null`. At runtime it is a
    // timestamp string; null satisfies the generated type for test fixtures.
    openedOccurredAt: null,
    closedOccurredAt: null,
    createdAt: "2026-01-01T10:00:00.000Z",
    updatedAt: "2026-01-01T10:00:00.000Z",
    status: "OPEN",
    paymentMethod: null,
    currency: "TRY",
    version: 1,
    items: [],
    subtotalKurus: 0,
    discounts: [],
    discountTotalKurus: 0,
    payments: [],
    paidTotalKurus: 0,
    changeDueKurus: 0,
    remainingTotalKurus: 0,
    totalKurus: 0,
    vatBreakdown: [],
    openedAt: "2026-01-01T10:00:00.000Z",
    closedAt: null,
    cancelledAt: null,
    cancellationReason: null,
    cancelledByUserId: null,
    unappliedPaymentKurus: 0,
    orderPhase: "OPEN_ORDER",
    orderPhaseUpdatedAt: null,
    tips: [],
    tipTotalKurus: 0,
    ...overrides,
  };
}

function makeListResponse(data: Bill[]): ListResponse<Bill> {
  return {
    data,
    meta: { nextCursor: null, hasMore: false },
  };
}

class FakeSocket {
  auth: { token: string };
  connected = true;
  readonly handlers = new Map<string, Set<(...args: unknown[]) => void>>();
  connectCalls = 0;
  disconnectCalls = 0;

  constructor(token: string) {
    this.auth = { token };
  }

  connect = () => {
    this.connectCalls += 1;
    this.connected = true;
    return this as unknown as ReturnType<RealtimeSocket["connect"]>;
  };

  disconnect = () => {
    this.disconnectCalls += 1;
    this.connected = false;
    return this as unknown as ReturnType<RealtimeSocket["disconnect"]>;
  };

  on = (event: string, listener: (...args: unknown[]) => void) => {
    const set = this.handlers.get(event) ?? new Set();
    set.add(listener);
    this.handlers.set(event, set);
    return this as unknown as ReturnType<RealtimeSocket["on"]>;
  };

  off = (event: string, listener?: (...args: unknown[]) => void) => {
    if (!listener) {
      this.handlers.delete(event);
    } else {
      this.handlers.get(event)?.delete(listener);
    }
    return this as unknown as ReturnType<RealtimeSocket["off"]>;
  };

  emitEvent(event: string, ...args: unknown[]) {
    for (const listener of this.handlers.get(event) ?? []) {
      listener(...args);
    }
  }
}

function makeManager(
  refreshFn: () => Promise<{
    accessToken: string;
    expiresIn: number;
  } | null> = async () => null,
) {
  return new SessionManager({
    locks: null,
    channelFactory: null,
    refreshFn,
    logoutFn: async () => undefined,
  });
}

describe("reconcileBillUpdated", () => {
  it("updates detail cache and ignores stale older versions", () => {
    const queryClient = createQueryClient();
    const v2 = makeBill({ version: 2, totalKurus: 19000 });
    const v1 = makeBill({ version: 1, totalKurus: 9500 });

    reconcileBillUpdated(queryClient, BUSINESS_ID, {
      bill: v2,
      previousTableId: null,
    });
    expect(
      queryClient.getQueryData<Bill>(billKeys.detail(BUSINESS_ID, "bill-1")),
    ).toEqual(v2);

    reconcileBillUpdated(queryClient, BUSINESS_ID, {
      bill: v1,
      previousTableId: null,
    });
    expect(
      queryClient.getQueryData<Bill>(billKeys.detail(BUSINESS_ID, "bill-1")),
    ).toEqual(v2);
  });

  it("prepends new OPEN bills and removes closed bills from OPEN lists", () => {
    const queryClient = createQueryClient();
    const openKey = billKeys.list(BUSINESS_ID, { status: "OPEN" });
    queryClient.setQueryData(openKey, makeListResponse([]));

    const opened = makeBill({
      id: "bill-new",
      tableId: "table-2" as unknown as Bill["tableId"],
      version: 1,
    });
    reconcileBillUpdated(queryClient, BUSINESS_ID, {
      bill: opened,
      previousTableId: null,
    });
    expect(queryClient.getQueryData<ListResponse<Bill>>(openKey)?.data).toEqual(
      [opened],
    );

    const closed = makeBill({
      id: "bill-new",
      tableId: "table-2" as unknown as Bill["tableId"],
      status: "CLOSED",
      version: 2,
    });
    reconcileBillUpdated(queryClient, BUSINESS_ID, {
      bill: closed,
      previousTableId: null,
    });
    expect(queryClient.getQueryData<ListResponse<Bill>>(openKey)?.data).toEqual(
      [],
    );
  });

  it("adds a new bill to the complete floor list", () => {
    const queryClient = createQueryClient();
    const key = billKeys.list(BUSINESS_ID, { status: "OPEN", limit: "all" });
    queryClient.setQueryData(key, makeListResponse([]));
    reconcileBillUpdated(queryClient, BUSINESS_ID, {
      bill: makeBill(),
      previousTableId: null,
    });
    expect(
      queryClient.getQueryData<ListResponse<Bill>>(key)?.data,
    ).toHaveLength(1);
  });

  it("moves a bill out of previousTableId list and updates target tableId and OPEN lists", () => {
    const queryClient = createQueryClient();
    const initial = makeBill({
      id: "bill-1",
      tableId: "table-1" as unknown as Bill["tableId"],
      version: 1,
    });
    const table1Key = billKeys.list(BUSINESS_ID, { tableId: "table-1" });
    const table2Key = billKeys.list(BUSINESS_ID, { tableId: "table-2" });
    const openKey = billKeys.list(BUSINESS_ID, { status: "OPEN" });

    queryClient.setQueryData(table1Key, makeListResponse([initial]));
    queryClient.setQueryData(table2Key, makeListResponse([]));
    queryClient.setQueryData(openKey, makeListResponse([initial]));

    const moved = makeBill({
      id: "bill-1",
      tableId: "table-2" as unknown as Bill["tableId"],
      version: 2,
    });
    reconcileBillUpdated(queryClient, BUSINESS_ID, {
      bill: moved,
      previousTableId: "table-1",
    });

    expect(
      queryClient.getQueryData<ListResponse<Bill>>(table1Key)?.data,
    ).toEqual([]);
    expect(
      queryClient.getQueryData<ListResponse<Bill>>(table2Key)?.data,
    ).toEqual([moved]);
    expect(queryClient.getQueryData<ListResponse<Bill>>(openKey)?.data).toEqual(
      [moved],
    );
  });
});

describe("linked tables", () => {
  const tables = ["table-1", "table-2"];
  const lists = (queryClient: ReturnType<typeof createQueryClient>) =>
    tables.map(
      (tableId) =>
        queryClient.getQueryData<ListResponse<Bill>>(
          billKeys.list(BUSINESS_ID, { status: "OPEN", tableId }),
        )?.data,
    );

  it("keeps the shared bill on every member table", () => {
    const queryClient = createQueryClient();
    const shared = makeBill({ tableIds: tables });
    for (const tableId of tables)
      queryClient.setQueryData(
        billKeys.list(BUSINESS_ID, { status: "OPEN", tableId }),
        makeListResponse([shared]),
      );

    const updated = makeBill({ tableIds: tables, version: 2 });
    reconcileBillUpdated(queryClient, BUSINESS_ID, {
      bill: updated,
      previousTableId: null,
    });
    expect(lists(queryClient)).toEqual([[updated], [updated]]);

    // Separated again: the bill stays on one table only.
    const separated = makeBill({ tableIds: ["table-1"], version: 3 });
    reconcileBillUpdated(queryClient, BUSINESS_ID, {
      bill: separated,
      previousTableId: null,
    });
    expect(lists(queryClient)).toEqual([[separated], []]);
  });

  it("applies table-group events and stops after unmount", () => {
    const queryClient = createQueryClient();
    const tablesKey = tableKeys.list(BUSINESS_ID);
    const manager = makeManager();
    manager.adoptTokens({ accessToken: "token-1", expiresIn: 900 });
    const socket = new FakeSocket("token-1");
    const { unmount } = renderHook(
      () =>
        useBillRealtime({
          businessId: BUSINESS_ID,
          manager,
          origin: "http://localhost:3000",
          socketFactory: () => socket as unknown as RealtimeSocket,
        }),
      {
        wrapper: ({ children }: { children: ReactNode }) => (
          <QueryClientProvider client={queryClient}>
            {children}
          </QueryClientProvider>
        ),
      },
    );
    queryClient.setQueryData(
      billKeys.list(BUSINESS_ID, { status: "OPEN", tableId: "table-2" }),
      makeListResponse([]),
    );
    const isStale = () =>
      queryClient.getQueryState(tablesKey)?.isInvalidated ?? false;

    const shared = makeBill({ tableIds: tables, version: 2 });
    queryClient.setQueryData(tablesKey, makeListResponse([]));
    act(() =>
      socket.emitEvent("table-group.updated", { group: {}, bill: shared }),
    );
    expect(lists(queryClient)[1]).toEqual([shared]);
    expect(isStale()).toBe(true);

    queryClient.setQueryData(tablesKey, makeListResponse([]));
    act(() =>
      socket.emitEvent("table-group.dissolved", {
        billId: null,
        tableIds: tables,
      }),
    );
    expect(isStale()).toBe(true);

    queryClient.setQueryData(tablesKey, makeListResponse([]));
    act(() => socket.emitEvent("tables.reordered", { tableIds: tables }));
    expect(isStale()).toBe(true);

    queryClient.setQueryData(notificationKeys.list(BUSINESS_ID), {
      pages: [],
    });
    act(() =>
      socket.emitEvent("notification.created", {
        id: "notification-1",
        actorUserId: null,
      }),
    );
    expect(
      queryClient.getQueryState(notificationKeys.list(BUSINESS_ID))
        ?.isInvalidated,
    ).toBe(true);

    unmount();
    for (const event of [
      "notification.created",
      "table-group.updated",
      "table-group.dissolved",
      "tables.reordered",
    ])
      expect(socket.handlers.get(event)?.size).toBe(0);
  });
});

describe("useBillRealtime", () => {
  it("skips connection when signed out or claim-less (no businessId)", () => {
    const queryClient = createQueryClient();
    const manager = makeManager();
    const factoryCalls: string[] = [];
    const socketFactory: SocketFactory = (url) => {
      factoryCalls.push(url);
      return new FakeSocket("unused") as unknown as RealtimeSocket;
    };

    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );

    const { rerender } = renderHook(
      ({ businessId }: { businessId: string | null }) =>
        useBillRealtime({
          businessId,
          manager,
          origin: "http://localhost:3000",
          socketFactory,
        }),
      { initialProps: { businessId: BUSINESS_ID as string | null }, wrapper },
    );

    expect(factoryCalls).toHaveLength(0);

    rerender({ businessId: null });
    act(() => {
      manager.adoptTokens({ accessToken: "token-1", expiresIn: 900 });
    });
    expect(factoryCalls).toHaveLength(0);
  });

  it("connects to /ws with auth payload, reconciles bill.updated, refreshes on server disconnect, and cleans up", async () => {
    const queryClient = createQueryClient();
    const refreshMock = vi
      .fn<() => Promise<{ accessToken: string; expiresIn: number } | null>>()
      .mockResolvedValueOnce({ accessToken: "token-2", expiresIn: 900 })
      .mockResolvedValueOnce(null);
    const manager = makeManager(refreshMock);
    manager.adoptTokens({ accessToken: "token-1", expiresIn: 900 });

    let activeSocket: FakeSocket | null = null;
    let capturedUrl = "";
    let capturedToken = "";
    const socketFactory: SocketFactory = (url, options) => {
      capturedUrl = url;
      capturedToken = options.auth.token;
      activeSocket = new FakeSocket(options.auth.token);
      return activeSocket as unknown as RealtimeSocket;
    };

    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );

    const { unmount } = renderHook(
      () =>
        useBillRealtime({
          businessId: BUSINESS_ID,
          manager,
          origin: "http://localhost:3000",
          socketFactory,
        }),
      { wrapper },
    );

    expect(capturedUrl).toBe("http://localhost:3000/ws");
    expect(capturedUrl).not.toContain("token=");
    expect(capturedToken).toBe("token-1");
    expect(activeSocket).not.toBeNull();
    expect(getRealtimeStatus()).toBe("connecting");
    act(() => {
      activeSocket!.emitEvent("connect");
    });
    expect(getRealtimeStatus()).toBe("connected");

    const updated = makeBill({ id: "bill-9", version: 3, totalKurus: 15000 });
    act(() => {
      activeSocket!.emitEvent("bill.updated", {
        bill: updated,
        previousTableId: null,
      });
    });

    expect(
      queryClient.getQueryData<Bill>(billKeys.detail(BUSINESS_ID, "bill-9")),
    ).toEqual(updated);

    await act(async () => {
      activeSocket!.connected = false;
      activeSocket!.emitEvent("disconnect", "io server disconnect");
      await Promise.resolve();
    });

    expect(refreshMock).toHaveBeenCalledTimes(1);
    expect(activeSocket!.auth).toEqual({ token: "token-2" });
    expect(activeSocket!.connectCalls).toBe(1);

    await act(async () => {
      activeSocket!.connected = false;
      activeSocket!.emitEvent("disconnect", "io server disconnect");
      await Promise.resolve();
    });

    expect(refreshMock).toHaveBeenCalledTimes(2);
    expect(activeSocket!.connected).toBe(false);
    const callsAfterFailedRefresh = activeSocket!.disconnectCalls;
    expect(callsAfterFailedRefresh).toBeGreaterThanOrEqual(1);

    unmount();
    expect(activeSocket!.disconnectCalls).toBe(callsAfterFailedRefresh);
    expect(getRealtimeStatus()).toBe("disconnected");
  });

  it("stays away after the gateway blocks the business", () => {
    const socket = new FakeSocket("token-1");
    const refreshAccessToken = vi.fn(async () => "token-2");
    const manager = {
      getAccessToken: () => "token-1",
      refreshAccessToken,
      subscribe: () => () => undefined,
    } as unknown as SessionManager;
    const disconnect = connectBillRealtime({
      businessId: "b1",
      manager,
      queryClient: createQueryClient(),
      origin: "http://test",
      socketFactory: () => socket as unknown as RealtimeSocket,
    });

    socket.emitEvent("access.blocked", { reason: "SHIFT_NOT_STARTED" });
    socket.emitEvent("disconnect", "io server disconnect");

    expect(refreshAccessToken).not.toHaveBeenCalled();
    disconnect();
  });
});
