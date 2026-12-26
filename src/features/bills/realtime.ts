/*
 * Realtime bill synchronization over Socket.IO (Web PLAN 5.4).
 *
 * Connects to the backend `/ws` namespace with the access token in the
 * Socket.IO auth handshake payload (never in the query string, which the
 * gateway rejects). Reconciles `bill.updated` broadcasts—including
 * `previousTableId` on table moves—and linked-table changes into TanStack
 * Query's detail and list caches for the active business without overwriting
 * newer HTTP responses.
 */

import type { QueryClient } from "@tanstack/react-query";
import { io, type Socket } from "socket.io-client";
import type { Bill, ListResponse, TableGroup } from "@/lib/api/types";
import type { SessionManager } from "@/lib/session/session";
import { billKeys } from "./keys";
import { orderSettingsKeys } from "@/features/orders/keys";
import { workKeys } from "@/features/work/keys";
import { billTableIds } from "./bill-display";
import { tableKeys } from "@/features/tables/keys";
import { requestKeys } from "@/features/requests/keys";
import {
  notifyNewOrder,
  notifyNewTableRequest,
  notifyOrderPhase,
} from "@/features/requests/notifications";
import {
  reconcilePrinterStatus,
  reconcilePrintJobUpdated,
  type PrinterStatusEventPayload,
  type PrintJobUpdatedEventPayload,
} from "@/features/printing/realtime";
import { beginRealtimeConnection } from "./realtime-status";

export interface BillUpdatedPayload {
  bill: Bill;
  previousTableId: string | null;
}

/** `order.phase.updated`; the bill itself arrives as `bill.updated`. */
export interface OrderPhaseUpdatedPayload {
  billId: string;
  tableId: string | null;
  orderPhase: NonNullable<Bill["orderPhase"]>;
  version: number;
}

export interface TableRequestUpdatedPayload {
  id: string;
  version: number;
  status?: string;
}

export function reconcileTableRequestUpdated(
  queryClient: QueryClient,
  businessId: string,
  payload: TableRequestUpdatedPayload,
): void {
  void payload;
  void queryClient.invalidateQueries({
    queryKey: requestKeys.all(businessId),
  });
}

export interface TableGroupUpdatedPayload {
  group: TableGroup;
  bill: Bill | null;
}

/**
 * Tables were linked, or a group ended (`table-group.dissolved` has no bill).
 * The shared bill is shown at once; table rows are refetched, because the
 * event names the group but not what every former member holds now.
 */
export function reconcileTableGroupChanged(
  queryClient: QueryClient,
  businessId: string,
  bill: Bill | null = null,
): void {
  if (bill)
    reconcileBillUpdated(queryClient, businessId, {
      bill,
      previousTableId: null,
    });
  void queryClient.invalidateQueries({ queryKey: tableKeys.all(businessId) });
  void queryClient.invalidateQueries({ queryKey: billKeys.all(businessId) });
}

export type RealtimeSocket = Pick<
  Socket,
  "auth" | "connected" | "connect" | "disconnect" | "on" | "off"
>;

export type SocketFactory = (
  url: string,
  options: {
    auth: { token: string };
    withCredentials: boolean;
    autoConnect: boolean;
    reconnection: boolean;
  },
) => RealtimeSocket;

export function getRealtimeOrigin(): string {
  return (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000").replace(
    /\/+$/,
    "",
  );
}

function defaultSocketFactory(
  url: string,
  options: {
    auth: { token: string };
    withCredentials: boolean;
    autoConnect: boolean;
    reconnection: boolean;
  },
): RealtimeSocket {
  return io(url, options);
}

/**
 * Reconciles a `bill.updated` event into TanStack Query's detail and
 * list caches for `businessId`. Guarded by `bill.version` so an older
 * broadcast never overwrites a newer HTTP response already in cache.
 */
export function reconcileBillUpdated(
  queryClient: QueryClient,
  businessId: string,
  payload: BillUpdatedPayload,
): void {
  const { bill } = payload;
  if (!bill || !bill.id) {
    return;
  }

  const detailKey = billKeys.detail(businessId, bill.id);
  queryClient.setQueryData<Bill>(detailKey, (existing) => {
    if (existing && existing.version > bill.version) {
      return existing;
    }
    return bill;
  });

  const listPrefix = [...billKeys.all(businessId), "list"] as const;
  const cachedLists = queryClient.getQueriesData<ListResponse<Bill>>({
    queryKey: listPrefix,
  });

  for (const [queryKey, oldList] of cachedLists) {
    if (!oldList) {
      continue;
    }
    // billKeys.list: ["business", businessId, "bills", "list", cursor, limit, status, tableId]
    const cursor = queryKey[4] ?? null;
    const statusFilter = queryKey[6] ?? null;
    const tableIdFilter = queryKey[7] ?? null;

    const matchesStatus = statusFilter === null || bill.status === statusFilter;
    const matchesTable =
      tableIdFilter === null ||
      billTableIds(bill).includes(String(tableIdFilter));
    const matchesFilter = matchesStatus && matchesTable;

    const existingIndex = oldList.data.findIndex((item) => item.id === bill.id);

    if (existingIndex >= 0) {
      const existingItem = oldList.data[existingIndex];
      if (existingItem && existingItem.version > bill.version) {
        continue;
      }
      if (!matchesFilter) {
        queryClient.setQueryData<ListResponse<Bill>>(queryKey, {
          ...oldList,
          data: oldList.data.filter((item) => item.id !== bill.id),
        });
      } else {
        const nextData = [...oldList.data];
        nextData[existingIndex] = bill;
        queryClient.setQueryData<ListResponse<Bill>>(queryKey, {
          ...oldList,
          data: nextData,
        });
      }
    } else if (cursor === null && matchesFilter) {
      queryClient.setQueryData<ListResponse<Bill>>(queryKey, {
        ...oldList,
        data: [bill, ...oldList.data],
      });
    }
  }
}

export interface ConnectBillRealtimeOptions {
  businessId: string;
  manager: SessionManager;
  queryClient: QueryClient;
  origin?: string;
  socketFactory?: SocketFactory;
}

/**
 * Opens a `/ws` Socket.IO connection for the active business and keeps
 * `socket.auth` synchronized with `SessionManager` token refreshes.
 */
export function connectBillRealtime({
  businessId,
  manager,
  queryClient,
  origin = getRealtimeOrigin(),
  socketFactory = defaultSocketFactory,
}: ConnectBillRealtimeOptions): () => void {
  const initialToken = manager.getAccessToken();
  if (!initialToken) {
    return () => undefined;
  }

  const connectionStatus = beginRealtimeConnection();

  const socket = socketFactory(`${origin}/ws`, {
    auth: { token: initialToken },
    withCredentials: false,
    autoConnect: true,
    reconnection: true,
  });

  let disposed = false;
  let refreshing = false;
  // The gateway closed the business to this person; do not come back until
  // the work status says so and the hook opens a new connection.
  let blocked = false;

  const refreshAndReconnect = async () => {
    if (disposed || refreshing || blocked) {
      return;
    }
    refreshing = true;
    try {
      const nextToken = await manager.refreshAccessToken();
      if (disposed) {
        return;
      }
      if (!nextToken) {
        socket.disconnect();
        return;
      }
      socket.auth = { token: nextToken };
      if (!socket.connected) {
        socket.connect();
      }
    } finally {
      refreshing = false;
    }
  };

  const handleBillUpdated = (payload: BillUpdatedPayload) => {
    if (!disposed) {
      reconcileBillUpdated(queryClient, businessId, payload);
      if (payload.bill?.items) notifyNewOrder(businessId, payload.bill);
    }
  };

  const handleTableRequestUpdated = (payload: TableRequestUpdatedPayload) => {
    if (!disposed) {
      if (payload.status === "PENDING") notifyNewTableRequest(businessId);
      reconcileTableRequestUpdated(queryClient, businessId, payload);
    }
  };

  const handleTableGroupUpdated = (payload: TableGroupUpdatedPayload) => {
    if (!disposed)
      reconcileTableGroupChanged(queryClient, businessId, payload.bill);
  };

  const handleTableGroupDissolved = () => {
    if (!disposed) reconcileTableGroupChanged(queryClient, businessId);
  };

  // The event only names the new order; the table lists are the source.
  const handleTablesReordered = () => {
    if (!disposed)
      void queryClient.invalidateQueries({
        queryKey: tableKeys.all(businessId),
      });
  };

  const handleOrderPhase = (payload: OrderPhaseUpdatedPayload) => {
    const { billId, tableId, orderPhase, version } = payload;
    if (disposed || orderPhase === "OPEN_ORDER") return;
    notifyOrderPhase(
      businessId,
      { billId, tableId, phase: orderPhase },
      version,
    );
  };

  const handlePrinterStatus = (payload: PrinterStatusEventPayload) => {
    if (!disposed) reconcilePrinterStatus(queryClient, businessId, payload);
  };

  const handlePrintJobUpdated = (payload: PrintJobUpdatedEventPayload) => {
    if (!disposed) reconcilePrintJobUpdated(queryClient, businessId, payload);
  };

  const handleDisconnect = (reason: string) => {
    connectionStatus.setStatus("disconnected");
    // The gateway calls client.disconnect(true) when the JWT is expired or
    // invalid, which surfaces as "io server disconnect" in Socket.IO.
    if (reason === "io server disconnect") {
      void refreshAndReconnect();
    }
  };

  const handleConnectError = () => {
    connectionStatus.setStatus("error");
    void refreshAndReconnect();
  };

  /** Outside working hours, or before the shift was started. */
  const handleAccessBlocked = () => {
    if (disposed) return;
    blocked = true;
    socket.disconnect();
    void queryClient.invalidateQueries({
      queryKey: workKeys.all(businessId),
    });
  };

  const handleOrderSettings = () => {
    if (!disposed)
      void queryClient.invalidateQueries({
        queryKey: orderSettingsKeys.all(businessId),
      });
  };

  const handleConnect = () => {
    connectionStatus.setStatus("connected");
  };

  socket.on("bill.updated", handleBillUpdated);
  socket.on("table-group.updated", handleTableGroupUpdated);
  socket.on("table-group.dissolved", handleTableGroupDissolved);
  socket.on("table-request.created", handleTableRequestUpdated);
  socket.on("table-request.updated", handleTableRequestUpdated);
  socket.on("tables.reordered", handleTablesReordered);
  socket.on("order.phase.updated", handleOrderPhase);
  socket.on("printer.status", handlePrinterStatus);
  socket.on("print.job.updated", handlePrintJobUpdated);
  socket.on("access.blocked", handleAccessBlocked);
  socket.on("order-settings.updated", handleOrderSettings);
  socket.on("connect", handleConnect);
  socket.on("disconnect", handleDisconnect);
  socket.on("connect_error", handleConnectError);

  const unsubscribeSession = manager.subscribe((state) => {
    if (disposed) {
      return;
    }
    if (state.status === "signed-out") {
      socket.disconnect();
      return;
    }
    const latestToken = manager.getAccessToken();
    if (latestToken) {
      socket.auth = { token: latestToken };
    }
  });

  return () => {
    disposed = true;
    unsubscribeSession();
    socket.off("bill.updated", handleBillUpdated);
    socket.off("table-group.updated", handleTableGroupUpdated);
    socket.off("table-group.dissolved", handleTableGroupDissolved);
    socket.off("table-request.created", handleTableRequestUpdated);
    socket.off("table-request.updated", handleTableRequestUpdated);
    socket.off("tables.reordered", handleTablesReordered);
    socket.off("order.phase.updated", handleOrderPhase);
    socket.off("printer.status", handlePrinterStatus);
    socket.off("print.job.updated", handlePrintJobUpdated);
    socket.off("access.blocked", handleAccessBlocked);
    socket.off("order-settings.updated", handleOrderSettings);
    socket.off("connect", handleConnect);
    socket.off("disconnect", handleDisconnect);
    socket.off("connect_error", handleConnectError);
    socket.disconnect();
    connectionStatus.end();
  };
}
