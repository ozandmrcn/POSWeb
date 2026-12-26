/*
 * Staff side of guest ordering (backend Phases 41, 43 and 46): settings,
 * printed table codes, waiter calls, kiosks and the pickup screen link.
 */
"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { requestKeys } from "@/features/requests/keys";
import type { TableRequest } from "@/features/requests/types";
import type { ApiClient } from "@/lib/api/client";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";

export const TABLE_CODE_MODES = [
  "MENU",
  "ORDER",
  "WAITER_CALL",
  "BOTH",
] as const;

export interface CustomerOrderSettings {
  tableCodeMode: (typeof TABLE_CODE_MODES)[number];
  tableMenuId: string | null;
  autoAcceptCustomerOrders: boolean;
  onlinePayments: boolean;
}

export const CALL_ROLES = ["MANAGER", "CASHIER", "WAITER"] as const;

export interface WaiterCallSettings {
  onPrintedMenus: boolean;
  onKiosks: boolean;
  roles: (typeof CALL_ROLES)[number][];
  customRoleIds: string[];
  openMinutes: number;
}

export interface TableCode {
  tableId: string;
  tableName: string;
  path: string;
  url: string | null;
  blocked: boolean;
}

export interface Kiosk {
  id: string;
  name: string;
  lastSeenAt: string | null;
}

export interface GuestAdminOptions {
  businessId: string | null;
  enabled?: boolean;
  client?: ApiClient;
  manager?: SessionManager;
}

function context({ client, manager = defaultSession }: GuestAdminOptions) {
  return { manager, client: client ?? createAuthenticatedClient(manager) };
}

const keys = (businessId: string | null, part: string) =>
  ["business", businessId, "guest-ordering", part] as const;

function useRead<T>(options: GuestAdminOptions, part: string, path: string) {
  const { manager, client } = context(options);
  return useQuery({
    queryKey: keys(options.businessId, part),
    enabled: (options.enabled ?? true) && Boolean(options.businessId),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(() => client.get<T>(path, { signal }), {
        method: "GET",
      }),
  });
}

/** Any change: send it, then read the business's guest ordering again. */
function useWrite<Input, Result = unknown>(
  options: GuestAdminOptions,
  method: "POST" | "PATCH" | "PUT" | "DELETE",
  send: (client: ApiClient, input: Input) => Promise<Result>,
) {
  const { manager, client } = context(options);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Input) =>
      manager.withSessionRetry(() => send(client, input), { method }),
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: ["business", options.businessId, "guest-ordering"],
      }),
  });
}

export const useCustomerOrderSettings = (options: GuestAdminOptions) =>
  useRead<CustomerOrderSettings>(
    options,
    "order-settings",
    "/v1/customer-order-settings",
  );

export const useSaveCustomerOrderSettings = (options: GuestAdminOptions) =>
  useWrite<Partial<CustomerOrderSettings>>(options, "PATCH", (client, input) =>
    client.patch("/v1/customer-order-settings", input),
  );

export const useWaiterCallSettings = (options: GuestAdminOptions) =>
  useRead<WaiterCallSettings>(
    options,
    "call-settings",
    "/v1/waiter-call-settings",
  );

export const useSaveWaiterCallSettings = (options: GuestAdminOptions) =>
  useWrite<Partial<WaiterCallSettings>>(options, "PATCH", (client, input) =>
    client.patch("/v1/waiter-call-settings", input),
  );

export const useTableCodes = (options: GuestAdminOptions) =>
  useRead<{ data: TableCode[] }>(options, "table-codes", "/v1/table-codes");

export type TableCodeAction =
  | { kind: "create" }
  | { kind: "block"; tableId: string; blocked: boolean }
  | { kind: "replace"; tableId: string; idempotencyKey: string }
  | { kind: "remove"; tableId: string };

export const useTableCodeAction = (options: GuestAdminOptions) =>
  useWrite<TableCodeAction>(options, "POST", (client, action) => {
    switch (action.kind) {
      case "create":
        return client.post("/v1/table-codes", {});
      case "block":
        return client.patch(`/v1/table-codes/${action.tableId}`, {
          blocked: action.blocked,
        });
      case "replace":
        return client.post(
          `/v1/table-codes/${action.tableId}/replace`,
          undefined,
          { idempotencyKey: action.idempotencyKey },
        );
      case "remove":
        return client.request({
          method: "DELETE",
          path: `/v1/table-codes/${action.tableId}`,
        });
    }
  });

export function useWaiterCalls(options: GuestAdminOptions) {
  const { manager, client } = context(options);
  return useQuery({
    // Under the request keys, so the table-request socket events refresh it.
    queryKey: [...requestKeys.all(options.businessId), "waiter-calls"],
    enabled: (options.enabled ?? true) && Boolean(options.businessId),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<{ data: TableRequest[] }>("/v1/waiter-calls", { signal }),
        { method: "GET" },
      ),
  });
}

export function useHandleWaiterCall(options: GuestAdminOptions) {
  const { manager, client } = context(options);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      call,
      action,
      idempotencyKey,
    }: {
      call: TableRequest;
      action: "take" | "finish";
      idempotencyKey: string;
    }) =>
      manager.withSessionRetry(
        () =>
          client.post(`/v1/waiter-calls/${call.id}/${action}`, undefined, {
            idempotencyKey,
            ifMatch: call.version,
          }),
        { method: "POST", idempotencyKey, ifMatch: call.version },
      ),
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey: requestKeys.all(options.businessId),
      }),
  });
}

export const useMutedTables = (options: GuestAdminOptions) =>
  useRead<{ tableIds: string[] }>(
    options,
    "muted-tables",
    "/v1/waiter-calls/muted-tables",
  );

export const useMuteTable = (options: GuestAdminOptions) =>
  useWrite<{ tableId: string; muted: boolean }>(
    options,
    "PUT",
    (client, { tableId, muted }) =>
      client.request({
        method: muted ? "PUT" : "DELETE",
        path: `/v1/waiter-calls/muted-tables/${tableId}`,
      }),
  );

export const useKiosks = (options: GuestAdminOptions) =>
  useRead<{ data: Kiosk[] }>(options, "kiosks", "/v1/kiosks");

export const useRevokeKiosk = (options: GuestAdminOptions) =>
  useWrite<string>(options, "DELETE", (client, kioskId) =>
    client.request({ method: "DELETE", path: `/v1/kiosks/${kioskId}` }),
  );

export const usePickupLink = (options: GuestAdminOptions) =>
  useRead<{ code: string }>(options, "pickup", "/v1/pickup-screen");

/** The secret is in this answer only; it is not cached. */
export function usePairKiosk(options: GuestAdminOptions) {
  const { manager, client } = context(options);
  const queryClient = useQueryClient();
  return useMutation({
    gcTime: 0,
    mutationFn: (name: string) =>
      manager.withSessionRetry(
        () =>
          client.post<{ kioskId: string; kioskSecret: string }>("/v1/kiosks", {
            name,
          }),
        { method: "POST" },
      ),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: keys(options.businessId, "kiosks"),
      }),
  });
}
