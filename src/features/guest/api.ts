/*
 * Unauthenticated guest calls (backend Phases 41, 44 and 46). No token is
 * sent and no session is restored. A price is never sent: the server prices
 * every line.
 */
"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import type { PublicMenu } from "@/features/public-menu/types";
import { apiClient, type ApiClient } from "@/lib/api/client";

export interface GuestTable {
  tableName: string;
  canOrder: boolean;
  canCallWaiter: boolean;
  isOpen: boolean;
  menu: PublicMenu | null;
}

export interface GuestOrderItem {
  productId: string;
  quantity: number;
  note?: string;
}

export interface GuestOrder {
  orderCode: string;
  orderNumber: number | null;
  status: "WAITING" | "ACCEPTED" | "REJECTED" | "CANCELLED";
  phase: "OPEN_ORDER" | "PREPARING" | "READY" | "SERVED" | null;
  tableName: string | null;
  lines: {
    productName: string;
    quantity: number;
    unitPriceKurus: number;
    note: string | null;
  }[];
  totalKurus: number;
  paidKurus: number;
  refundedKurus: number;
  canPayOnline: boolean;
  note: string | null;
}

export type CallReason = "ORDER" | "BILL" | "OTHER";

export interface GuestCall {
  callCode: string;
  status: "WAITING" | "TAKEN" | "DONE" | "CANCELLED" | "EXPIRED";
  reason: CallReason;
  expiresAt: string;
}

export interface CallInput {
  reason: CallReason;
  note?: string;
}

export interface Buyer {
  name: string;
  surname: string;
  email: string;
  gsmNumber: string;
  identityNumber: string;
  address: string;
  city: string;
}

const PUBLIC = { withAuth: false } as const;
const POLL_MS = 5000;

export function useGuestTable(code: string, client: ApiClient = apiClient) {
  return useQuery({
    queryKey: ["guest", "table", code],
    queryFn: ({ signal }) =>
      client.get<GuestTable>(`/v1/public/tables/${encodeURIComponent(code)}`, {
        ...PUBLIC,
        signal,
      }),
  });
}

export function useCreateGuestOrder(
  code: string,
  client: ApiClient = apiClient,
) {
  return useMutation({
    mutationFn: ({
      items,
      note,
      idempotencyKey,
    }: {
      items: GuestOrderItem[];
      note?: string;
      idempotencyKey: string;
    }) =>
      client.post<GuestOrder>(
        `/v1/public/tables/${encodeURIComponent(code)}/orders`,
        { items, ...(note && { note }) },
        { ...PUBLIC, idempotencyKey },
      ),
  });
}

/** Guests have no socket, so an unfinished order is asked for again. */
export function isOrderSettled(order: GuestOrder): boolean {
  if (order.status === "REJECTED" || order.status === "CANCELLED") return true;
  return order.phase === "SERVED" && order.paidKurus >= order.totalKurus;
}

export function useGuestOrder(
  orderCode: string,
  client: ApiClient = apiClient,
) {
  return useQuery({
    queryKey: ["guest", "order", orderCode],
    queryFn: ({ signal }) =>
      client.get<GuestOrder>(
        `/v1/public/orders/${encodeURIComponent(orderCode)}`,
        { ...PUBLIC, signal },
      ),
    refetchInterval: (query) =>
      query.state.data && !isOrderSettled(query.state.data) ? POLL_MS : false,
  });
}

/** The buyer form goes to the server once and is kept nowhere. */
export function useStartOrderPayment(
  orderCode: string,
  client: ApiClient = apiClient,
) {
  return useMutation({
    gcTime: 0,
    mutationFn: ({
      buyer,
      idempotencyKey,
    }: {
      buyer: Buyer;
      idempotencyKey: string;
    }) =>
      client.post<{ paymentPageUrl: string }>(
        `/v1/public/orders/${encodeURIComponent(orderCode)}/payments`,
        buyer,
        { ...PUBLIC, idempotencyKey },
      ),
  });
}

/** Where the call is placed: a table code page or a printed menu. */
export function useCallWaiter(
  place: { tableCode: string } | { qrMenuId: string },
  client: ApiClient = apiClient,
) {
  return useMutation({
    mutationFn: ({
      input,
      tableCode,
      idempotencyKey,
    }: {
      input: CallInput;
      /** The table picked on a printed menu. */
      tableCode?: string;
      idempotencyKey: string;
    }) =>
      "tableCode" in place
        ? client.post<GuestCall>(
            `/v1/public/tables/${encodeURIComponent(place.tableCode)}/calls`,
            input,
            { ...PUBLIC, idempotencyKey },
          )
        : client.post<GuestCall>(
            `/v1/public/qr-menus/${encodeURIComponent(place.qrMenuId)}/calls`,
            { ...input, tableCode },
            { ...PUBLIC, idempotencyKey },
          ),
  });
}

export function useCallTables(qrMenuId: string, client: ApiClient = apiClient) {
  return useQuery({
    queryKey: ["guest", "call-tables", qrMenuId],
    retry: false,
    queryFn: ({ signal }) =>
      client.get<{
        canCallWaiter: boolean;
        tables: { tableCode: string; name: string }[];
      }>(`/v1/public/qr-menus/${encodeURIComponent(qrMenuId)}/call-tables`, {
        ...PUBLIC,
        signal,
      }),
  });
}

export function useGuestCall(
  callCode: string | null,
  client: ApiClient = apiClient,
) {
  return useQuery({
    queryKey: ["guest", "call", callCode],
    enabled: Boolean(callCode),
    queryFn: ({ signal }) =>
      client.get<GuestCall>(`/v1/public/calls/${callCode}`, {
        ...PUBLIC,
        signal,
      }),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === "WAITING" || status === "TAKEN" ? POLL_MS : false;
    },
  });
}

export function useCancelCall(client: ApiClient = apiClient) {
  return useMutation({
    mutationFn: (callCode: string) =>
      client.post<GuestCall>(
        `/v1/public/calls/${callCode}/cancel`,
        undefined,
        PUBLIC,
      ),
  });
}
