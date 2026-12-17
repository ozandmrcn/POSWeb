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
import type { Bill, ListResponse } from "@/lib/api/types";
import { billKeys } from "@/features/bills/keys";
import { useBillRealtime } from "@/features/bills/hooks/use-bill-realtime";
import {
  reconcileBillUpdated,
  type RealtimeSocket,
  type SocketFactory,
} from "@/features/bills/realtime";
import { createQueryClient } from "@/lib/query/create-query-client";
import { SessionManager } from "@/lib/session/session";

const BUSINESS_ID = "business-1";

function makeBill(overrides: Partial<Bill> = {}): Bill {
  return {
    id: "bill-1",
    tableId: "table-1",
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
    ...overrides,
  };
}

function makeListResponse(data: Bill[]): ListResponse<Bill> {
  return {
    data,
    meta: { nextCursor: null, hasMore: false },
  };
}

class FakeSocket implements RealtimeSocket {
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
  refreshFn: () => Promise<{ accessToken: string; expiresIn: number } | null> = async () =>
    null,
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

    const opened = makeBill({ id: "bill-new", tableId: "table-2", version: 1 });
    reconcileBillUpdated(queryClient, BUSINESS_ID, {
      bill: opened,
      previousTableId: null,
    });
    expect(
      queryClient.getQueryData<ListResponse<Bill>>(openKey)?.data,
    ).toEqual([opened]);

    const closed = makeBill({
      id: "bill-new",
      tableId: "table-2",
      status: "CLOSED",
      version: 2,
    });
    reconcileBillUpdated(queryClient, BUSINESS_ID, {
      bill: closed,
      previousTableId: null,
    });
    expect(
      queryClient.getQueryData<ListResponse<Bill>>(openKey)?.data,
    ).toEqual([]);
  });

  it("moves a bill out of previousTableId list and updates target tableId and OPEN lists", () => {
    const queryClient = createQueryClient();
    const initial = makeBill({ id: "bill-1", tableId: "table-1", version: 1 });
    const table1Key = billKeys.list(BUSINESS_ID, { tableId: "table-1" });
    const table2Key = billKeys.list(BUSINESS_ID, { tableId: "table-2" });
    const openKey = billKeys.list(BUSINESS_ID, { status: "OPEN" });

    queryClient.setQueryData(table1Key, makeListResponse([initial]));
    queryClient.setQueryData(table2Key, makeListResponse([]));
    queryClient.setQueryData(openKey, makeListResponse([initial]));

    const moved = makeBill({ id: "bill-1", tableId: "table-2", version: 2 });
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
    expect(
      queryClient.getQueryData<ListResponse<Bill>>(openKey)?.data,
    ).toEqual([moved]);
  });
});

describe("useBillRealtime", () => {
  it("skips connection when signed out or claim-less (no businessId)", () => {
    const queryClient = createQueryClient();
    const manager = makeManager();
    const factoryCalls: string[] = [];
    const socketFactory: SocketFactory = (url) => {
      factoryCalls.push(url);
      return new FakeSocket("unused");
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
      return activeSocket;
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
  });
});
