/*
 * Money the business received online (backend Phase 45). The same shapes are
 * read by the owner and, per business, by the admin; the two never share a
 * session, so every hook takes its surface. Amounts are shown as sent.
 */
"use client";

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useState } from "react";
import {
  adminSession,
  createAuthenticatedClient,
  session,
  type SessionManager,
} from "@/lib/session/session";

export interface Totals {
  grossKurus: number;
  providerFeeKurus: number;
  commissionKurus: number;
  refundedKurus: number;
  paidOutKurus: number;
  correctionKurus: number;
  balanceKurus: number;
  waitingKurus: number;
  payableKurus: number;
}

export interface OnlinePayment {
  id: string;
  orderNumber: number | null;
  amountKurus: number;
  providerFeeKurus: number;
  commissionKurus: number;
  refundedKurus: number;
  paidAt: string;
}

export interface LedgerEntry {
  id: string;
  type:
    | "PAYMENT"
    | "PROVIDER_FEE"
    | "COMMISSION"
    | "REFUND"
    | "PAYOUT"
    | "CORRECTION";
  amountKurus: number;
  reason: string | null;
  createdAt: string;
}

export interface Payout {
  id: string;
  amountKurus: number;
  paidOn: string;
  method: "ACCOUNT" | "CASH" | "OTHER";
  accountValue: string | null;
  accountHolderName: string | null;
  note: string | null;
  isReversed: boolean;
}

export interface Refund {
  id: string;
  businessId: string;
  paymentId: string;
  orderNumber: number | null;
  amountKurus: number;
  reason: string;
  status: "REQUESTED" | "REJECTED" | "SENDING" | "UNKNOWN" | "DONE" | "FAILED";
  rejectionReason: string | null;
  createdAt: string;
}

export interface PayoutAccount {
  id: string;
  kind: "IBAN" | "PHONE" | "EMAIL";
  value: string;
  holderName: string;
  label: string | null;
  isNew: boolean;
}

export type AccountInput = Pick<PayoutAccount, "kind" | "value" | "holderName">;

export interface BusinessRow extends Totals {
  businessId: string;
  businessName: string | null;
}

export interface Settings {
  commissionBasisPoints: number;
  payableAfterDays: number;
}

interface Page<T> {
  data: T[];
  meta: { nextCursor: string | null; hasMore: boolean };
}

/** Whose money: the signed-in owner's, or a business seen by the admin. */
export type Surface =
  | { kind: "owner"; businessId: string | null }
  | { kind: "admin"; businessId: string };

const ADMIN = "/v1/admin/online-payments";

export function paths(surface: Surface) {
  if (surface.kind === "owner") {
    return {
      summary: "/v1/online-payments/summary",
      payments: "/v1/online-payments",
      entries: "/v1/online-payments/entries",
      payouts: "/v1/online-payments/payouts",
      refunds: "/v1/online-payments/refunds",
      accounts: "/v1/payout-accounts",
      refund: (paymentId: string) => `/v1/online-payments/${paymentId}/refunds`,
    };
  }
  const base = `${ADMIN}/businesses/${surface.businessId}`;
  return {
    summary: `${base}/summary`,
    payments: `${base}/payments`,
    entries: `${base}/entries`,
    payouts: `${base}/payouts`,
    refunds: `${ADMIN}/refunds?businessId=${surface.businessId}`,
    accounts: `${base}/payout-accounts`,
    refund: (paymentId: string) => `${base}/payments/${paymentId}/refunds`,
  };
}

/** Query keys keep the two surfaces and every business apart. */
export const moneyKey = (surface: Surface) =>
  surface.kind === "owner"
    ? (["business", surface.businessId, "online-payments"] as const)
    : (["admin", "online-payments", surface.businessId] as const);

export function useSurface(kind: Surface["kind"], injected?: SessionManager) {
  const manager = injected ?? (kind === "admin" ? adminSession : session);
  const [client] = useState(() => createAuthenticatedClient(manager));
  return { manager, client };
}

export function useMoneyRead<T>(surface: Surface, path: string) {
  const { manager, client } = useSurface(surface.kind);
  return useQuery({
    queryKey: [...moneyKey(surface), path],
    enabled: Boolean(surface.businessId),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(() => client.get<T>(path, { signal }), {
        method: "GET",
      }),
  });
}

export function useMoneyList<T>(surface: Surface, path: string) {
  const { manager, client } = useSurface(surface.kind);
  return useInfiniteQuery({
    queryKey: [...moneyKey(surface), "list", path],
    enabled: Boolean(surface.businessId),
    queryFn: ({ pageParam, signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<Page<T>>(path, {
            query: { limit: 20, cursor: pageParam },
            signal,
          }),
        { method: "GET" },
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) =>
      last.meta?.hasMore ? (last.meta.nextCursor ?? undefined) : undefined,
    select: (result) => result.pages.flatMap((page) => page.data),
  });
}

export interface Write {
  method: "POST" | "PUT" | "PATCH" | "DELETE";
  path: string;
  body?: unknown;
  idempotencyKey?: string;
}

/** Every change of this screen; the lists are read again afterwards. */
export function useMoneyWrite(surface: Surface) {
  const { manager, client } = useSurface(surface.kind);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (write: Write) =>
      manager.withSessionRetry(() => client.request<unknown>(write), {
        method: write.method,
        idempotencyKey: write.idempotencyKey,
      }),
    onSettled: () =>
      queryClient.invalidateQueries({
        queryKey:
          surface.kind === "admin"
            ? ["admin", "online-payments"]
            : moneyKey(surface),
      }),
  });
}

/** Percent text ("2.5") as basis points, or null when it is not one. */
export function parseBasisPoints(text: string): number | null {
  const match = /^(\d{1,2})(?:[.,](\d{1,2}))?$/.exec(text.trim());
  if (!match) return null;
  const value =
    Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return value <= 5000 ? value : null;
}
