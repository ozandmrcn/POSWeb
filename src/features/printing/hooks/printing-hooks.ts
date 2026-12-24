/*
 * Cloud printing & stations hooks (Phase 20.1, backend Phase 21).
 *
 * One hook per endpoint. Every read replays once on 401 via
 * `manager.withSessionRetry`. Reprint and bill-print send `Idempotency-Key`
 * so retries never duplicate a physical print.
 */
"use client";

import {
  mutationOptions,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { createIdempotencyKey, type ApiClient } from "@/lib/api/client";
import type {
  AssignStationProductsRequest,
  AssignStationProductsResponse,
  CreateStationRequest,
  ListPrintDevicesResponse,
  ListStationsResponse,
  PairPrintDeviceRequest,
  PairPrintDeviceResponse,
  PrintBillRequest,
  PrintBillResponse,
  PrintDevice,
  PrinterStatusResponse,
  PrintJob,
  PrintJobHistoryResponse,
  PrintRoute,
  PrintSettings,
  RenamePrintDeviceRequest,
  ReorderStationsRequest,
  SetPrintRouteRequest,
  Station,
  UpdatePrintSettingsRequest,
  UpdateStationRequest,
} from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { printingKeys, type PrintJobHistoryParams } from "../keys";

export interface PrintingHookOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
  enabled?: boolean;
}

function getContext(options: PrintingHookOptions) {
  const manager = options.manager ?? defaultSession;
  return {
    manager,
    client: options.client ?? createAuthenticatedClient(manager),
    businessId: options.businessId ?? null,
  };
}

function invalidatePrinting(
  queryClient: ReturnType<typeof useQueryClient>,
  businessId: string | null,
) {
  return queryClient.invalidateQueries({
    queryKey: printingKeys.all(businessId),
  });
}

/* ── Printer status ─────────────────────────────────────────────────────── */

export function printerStatusQueryOptions(options: PrintingHookOptions = {}) {
  const { manager, client, businessId } = getContext(options);
  return queryOptions({
    queryKey: printingKeys.status(businessId),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<PrinterStatusResponse>("/v1/printers/status", { signal }),
        { method: "GET" },
      ),
  });
}

export function usePrinterStatus(options: PrintingHookOptions = {}) {
  return useQuery({
    ...printerStatusQueryOptions(options),
    enabled: options.enabled ?? true,
  });
}

/* ── Stations ───────────────────────────────────────────────────────────── */

export function listStationsQueryOptions(
  options: PrintingHookOptions & { includeArchived?: boolean } = {},
) {
  const { manager, client, businessId } = getContext(options);
  const includeArchived = options.includeArchived ?? false;
  return queryOptions({
    queryKey: printingKeys.stations(businessId, includeArchived),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<ListStationsResponse>("/v1/stations", {
            query: includeArchived ? { includeArchived: true } : undefined,
            signal,
          }),
        { method: "GET" },
      ),
  });
}

export function useListStations(
  options: PrintingHookOptions & { includeArchived?: boolean } = {},
) {
  return useQuery({
    ...listStationsQueryOptions(options),
    enabled: options.enabled ?? true,
  });
}

export function useCreateStation(options: PrintingHookOptions = {}) {
  const { manager, client, businessId } = getContext(options);
  const queryClient = useQueryClient();
  return useMutation(
    mutationOptions({
      mutationFn: (input: CreateStationRequest) =>
        manager.withSessionRetry(
          () => client.post<Station>("/v1/stations", input),
          { method: "POST" },
        ),
      onSuccess: () => invalidatePrinting(queryClient, businessId),
    }),
  );
}

export function useUpdateStation(options: PrintingHookOptions = {}) {
  const { manager, client, businessId } = getContext(options);
  const queryClient = useQueryClient();
  return useMutation(
    mutationOptions({
      mutationFn: ({
        stationId,
        input,
      }: {
        stationId: string;
        input: UpdateStationRequest;
      }) =>
        manager.withSessionRetry(
          () => client.patch<Station>(`/v1/stations/${stationId}`, input),
          { method: "PATCH" },
        ),
      onSuccess: () => invalidatePrinting(queryClient, businessId),
    }),
  );
}

export function useArchiveStation(options: PrintingHookOptions = {}) {
  const { manager, client, businessId } = getContext(options);
  const queryClient = useQueryClient();
  return useMutation(
    mutationOptions({
      mutationFn: (stationId: string) =>
        manager.withSessionRetry(
          () => client.delete<void>(`/v1/stations/${stationId}`),
          { method: "DELETE" },
        ),
      onSuccess: () => invalidatePrinting(queryClient, businessId),
    }),
  );
}

export function useReorderStations(options: PrintingHookOptions = {}) {
  const { manager, client, businessId } = getContext(options);
  const queryClient = useQueryClient();
  return useMutation(
    mutationOptions({
      mutationFn: (input: ReorderStationsRequest) =>
        manager.withSessionRetry(
          () => client.put<ListStationsResponse>("/v1/stations/order", input),
          { method: "PUT" },
        ),
      onSuccess: () => invalidatePrinting(queryClient, businessId),
    }),
  );
}

export function useAssignStationProducts(options: PrintingHookOptions = {}) {
  const { manager, client, businessId } = getContext(options);
  const queryClient = useQueryClient();
  return useMutation(
    mutationOptions({
      mutationFn: ({
        stationId,
        input,
      }: {
        stationId: string;
        input: AssignStationProductsRequest;
      }) =>
        manager.withSessionRetry(
          () =>
            client.put<AssignStationProductsResponse>(
              `/v1/stations/${stationId}/products`,
              input,
            ),
          { method: "PUT" },
        ),
      onSuccess: () => {
        void invalidatePrinting(queryClient, businessId);
        void queryClient.invalidateQueries({
          queryKey: ["business", businessId, "catalog"],
        });
      },
    }),
  );
}

/* ── Routes ─────────────────────────────────────────────────────────────── */

export function useSetPrintRoute(options: PrintingHookOptions = {}) {
  const { manager, client, businessId } = getContext(options);
  const queryClient = useQueryClient();
  return useMutation(
    mutationOptions({
      mutationFn: ({
        stationId,
        input,
      }: {
        stationId: string;
        input: SetPrintRouteRequest;
      }) =>
        manager.withSessionRetry(
          () =>
            client.put<PrintRoute>(`/v1/stations/${stationId}/route`, input),
          { method: "PUT" },
        ),
      onSuccess: () => invalidatePrinting(queryClient, businessId),
    }),
  );
}

export function useRemovePrintRoute(options: PrintingHookOptions = {}) {
  const { manager, client, businessId } = getContext(options);
  const queryClient = useQueryClient();
  return useMutation(
    mutationOptions({
      mutationFn: (stationId: string) =>
        manager.withSessionRetry(
          () => client.delete<void>(`/v1/stations/${stationId}/route`),
          { method: "DELETE" },
        ),
      onSuccess: () => invalidatePrinting(queryClient, businessId),
    }),
  );
}

export function useTestPrintStation(options: PrintingHookOptions = {}) {
  const { manager, client, businessId } = getContext(options);
  const queryClient = useQueryClient();
  return useMutation(
    mutationOptions({
      mutationFn: (stationId: string) =>
        manager.withSessionRetry(
          () => client.post<PrintJob>(`/v1/stations/${stationId}/test-print`),
          { method: "POST" },
        ),
      onSuccess: () =>
        queryClient.invalidateQueries({
          queryKey: printingKeys.jobs(businessId),
        }),
    }),
  );
}

/* ── Devices ────────────────────────────────────────────────────────────── */

export function listPrintDevicesQueryOptions(
  options: PrintingHookOptions = {},
) {
  const { manager, client, businessId } = getContext(options);
  return queryOptions({
    queryKey: printingKeys.devices(businessId),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<ListPrintDevicesResponse>("/v1/print-devices", { signal }),
        { method: "GET" },
      ),
  });
}

export function useListPrintDevices(options: PrintingHookOptions = {}) {
  return useQuery({
    ...listPrintDevicesQueryOptions(options),
    enabled: options.enabled ?? true,
  });
}

export function usePairPrintDevice(options: PrintingHookOptions = {}) {
  const { manager, client, businessId } = getContext(options);
  const queryClient = useQueryClient();
  return useMutation(
    mutationOptions({
      mutationFn: (input: PairPrintDeviceRequest) =>
        manager.withSessionRetry(
          () =>
            client.post<PairPrintDeviceResponse>("/v1/print-devices", input),
          { method: "POST" },
        ),
      onSuccess: () => invalidatePrinting(queryClient, businessId),
    }),
  );
}

export function useRenamePrintDevice(options: PrintingHookOptions = {}) {
  const { manager, client, businessId } = getContext(options);
  const queryClient = useQueryClient();
  return useMutation(
    mutationOptions({
      mutationFn: ({
        deviceId,
        input,
      }: {
        deviceId: string;
        input: RenamePrintDeviceRequest;
      }) =>
        manager.withSessionRetry(
          () =>
            client.patch<PrintDevice>(`/v1/print-devices/${deviceId}`, input),
          { method: "PATCH" },
        ),
      onSuccess: () => invalidatePrinting(queryClient, businessId),
    }),
  );
}

export function useRevokePrintDevice(options: PrintingHookOptions = {}) {
  const { manager, client, businessId } = getContext(options);
  const queryClient = useQueryClient();
  return useMutation(
    mutationOptions({
      mutationFn: (deviceId: string) =>
        manager.withSessionRetry(
          () => client.delete<void>(`/v1/print-devices/${deviceId}`),
          { method: "DELETE" },
        ),
      onSuccess: () => invalidatePrinting(queryClient, businessId),
    }),
  );
}

/* ── Jobs & Bill printing ───────────────────────────────────────────────── */

export function listPrintJobsQueryOptions(
  options: PrintingHookOptions & PrintJobHistoryParams = {},
) {
  const { manager, client, businessId } = getContext(options);
  const query: PrintJobHistoryParams = {
    status: options.status,
    stationId: options.stationId,
    billId: options.billId,
    from: options.from,
    limit: options.limit,
    cursor: options.cursor,
  };
  return queryOptions({
    queryKey: printingKeys.jobsList(businessId, query),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<PrintJobHistoryResponse>("/v1/print-jobs", {
            query: {
              status: query.status,
              stationId: query.stationId,
              billId: query.billId,
              from: query.from,
              limit: query.limit,
              cursor: query.cursor,
            },
            signal,
          }),
        { method: "GET" },
      ),
  });
}

export function useListPrintJobs(
  options: PrintingHookOptions & PrintJobHistoryParams = {},
) {
  return useQuery({
    ...listPrintJobsQueryOptions(options),
    enabled: options.enabled ?? true,
  });
}

export function useReprintJob(options: PrintingHookOptions = {}) {
  const { manager, client, businessId } = getContext(options);
  const queryClient = useQueryClient();
  return useMutation(
    mutationOptions({
      mutationFn: ({
        jobId,
        idempotencyKey = createIdempotencyKey(),
      }: {
        jobId: string;
        idempotencyKey?: string;
      }) =>
        manager.withSessionRetry(
          () =>
            client.post<PrintJob>(
              `/v1/print-jobs/${jobId}/reprint`,
              undefined,
              {
                headers: { "Idempotency-Key": idempotencyKey },
              },
            ),
          { method: "POST" },
        ),
      onSuccess: () =>
        queryClient.invalidateQueries({
          queryKey: printingKeys.jobs(businessId),
        }),
    }),
  );
}

export function usePrintBill(options: PrintingHookOptions = {}) {
  const { manager, client, businessId } = getContext(options);
  const queryClient = useQueryClient();
  return useMutation(
    mutationOptions({
      mutationFn: ({
        billId,
        input,
        idempotencyKey = createIdempotencyKey(),
      }: {
        billId: string;
        input: PrintBillRequest;
        idempotencyKey?: string;
      }) =>
        manager.withSessionRetry(
          () =>
            client.post<PrintBillResponse>(`/v1/bills/${billId}/print`, input, {
              headers: { "Idempotency-Key": idempotencyKey },
            }),
          { method: "POST" },
        ),
      onSuccess: (_data, variables) => {
        void queryClient.invalidateQueries({
          queryKey: printingKeys.jobs(businessId),
        });
        void queryClient.invalidateQueries({
          queryKey: printingKeys.jobsByBill(businessId, variables.billId),
        });
      },
    }),
  );
}

/* ── Settings ───────────────────────────────────────────────────────────── */

export function printSettingsQueryOptions(options: PrintingHookOptions = {}) {
  const { manager, client, businessId } = getContext(options);
  return queryOptions({
    queryKey: printingKeys.settings(businessId),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () => client.get<PrintSettings>("/v1/print-settings", { signal }),
        { method: "GET" },
      ),
  });
}

export function usePrintSettings(options: PrintingHookOptions = {}) {
  return useQuery({
    ...printSettingsQueryOptions(options),
    enabled: options.enabled ?? true,
  });
}

export function useUpdatePrintSettings(options: PrintingHookOptions = {}) {
  const { manager, client, businessId } = getContext(options);
  const queryClient = useQueryClient();
  return useMutation(
    mutationOptions({
      mutationFn: (input: UpdatePrintSettingsRequest) =>
        manager.withSessionRetry(
          () => client.patch<PrintSettings>("/v1/print-settings", input),
          { method: "PATCH" },
        ),
      onSuccess: (data) => {
        queryClient.setQueryData(printingKeys.settings(businessId), data);
        void queryClient.invalidateQueries({
          queryKey: printingKeys.settings(businessId),
        });
      },
    }),
  );
}
