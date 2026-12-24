/*
 * Realtime cache reconciliation helpers for cloud printing (Phase 20.1,
 * backend 21.3 / 21.8). Invoked by the shared tenant Socket.IO connection in
 * `features/bills/realtime.ts` so there is only one socket per session.
 */
import type { QueryClient } from "@tanstack/react-query";
import { printingKeys } from "./keys";

export interface PrinterStatusEventPayload {
  deviceId: string;
  online: boolean;
  reason: "connected" | "disconnected" | "printers" | "revoked" | "routes";
}

export interface PrintJobUpdatedEventPayload {
  id: string;
  billId: string | null;
  stationId: string | null;
  kind: "KITCHEN_TICKET" | "BILL_SUMMARY" | "PAYMENT_SLIP" | "TEST";
  status:
    | "QUEUED"
    | "DELIVERED"
    | "PRINTED"
    | "FAILED"
    | "EXPIRED"
    | "CANCELLED"
    | "UNROUTED";
}

export function reconcilePrinterStatus(
  queryClient: QueryClient,
  businessId: string,
  payload: PrinterStatusEventPayload,
): void {
  void payload;
  void queryClient.invalidateQueries({
    queryKey: printingKeys.status(businessId),
  });
  void queryClient.invalidateQueries({
    queryKey: printingKeys.devices(businessId),
  });
}

export function reconcilePrintJobUpdated(
  queryClient: QueryClient,
  businessId: string,
  payload: PrintJobUpdatedEventPayload,
): void {
  void queryClient.invalidateQueries({
    queryKey: printingKeys.jobs(businessId),
  });
  if (payload.billId) {
    void queryClient.invalidateQueries({
      queryKey: printingKeys.jobsByBill(businessId, payload.billId),
    });
  }
}
