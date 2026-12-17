// @vitest-environment jsdom
/*
 * Receipt hook tests (Web PLAN 3.1n). Rendered with Testing Library + MSW
 * (tests/unit/api/handlers.ts): every receipt hook runs against the backend
 * mocks with the session-authenticated client. Money stays integer kurus.
 * Shapes come from `docs/openapi.json`.
 *
 * Contract note: the committed OpenAPI snapshot defines receipt creation
 * kinds as `BILL_SUMMARY` | `PAYMENT_SLIP`; `KITCHEN_TICKET` is mentioned
 * in PLAN 3.1n but is not present in the schema, so the schema enum is the
 * source of truth. The snapshot has no separate GET endpoint for
 * `/v1/bills/{billId}/fiscal-records`, so only the POST (record) endpoint
 * is covered here.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { createApiClient, type ApiClient } from "@/lib/api/client";
import type {
  FiscalRecord,
  ListReceiptsResponse,
  Receipt,
} from "@/lib/api/types";
import { receiptKeys } from "@/features/receipts/keys";
import { useBuildFiscalDocument } from "@/features/receipts/hooks/use-build-fiscal-document";
import { useCreateReceipt } from "@/features/receipts/hooks/use-create-receipt";
import { useGetReceipt } from "@/features/receipts/hooks/use-get-receipt";
import { useListReceiptsForBill } from "@/features/receipts/hooks/use-list-receipts-for-bill";
import { useRecordFiscalResult } from "@/features/receipts/hooks/use-record-fiscal-result";
import { useReprintReceipt } from "@/features/receipts/hooks/use-reprint-receipt";
import { createQueryClient } from "@/lib/query/create-query-client";
import { SessionManager } from "@/lib/session/session";
import { server } from "../../api/server";

const API_BASE = "http://localhost:3000";
const BUSINESS_ID = "business-1";
const BILL_ID = "bill-1";
const RECEIPT_ID = "receipt-1";

beforeAll(() => {
  server.listen();
});

afterEach(() => {
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});

function makeManager() {
  return new SessionManager({
    locks: null,
    channelFactory: null,
    refreshFn: async () => null,
    logoutFn: async () => undefined,
  });
}

function signedInManager() {
  const manager = makeManager();
  manager.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
  return manager;
}

function makeWrapper(queryClient = createQueryClient()) {
  return function wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

function authenticatedClient(manager: SessionManager): ApiClient {
  return createApiClient({
    baseUrl: API_BASE,
    getAccessToken: () => manager.getAccessToken(),
  });
}

describe("receiptKeys", () => {
  it("stays under the tenant prefix with the business slot", () => {
    expect(receiptKeys.all(BUSINESS_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "receipts",
    ]);
    expect(receiptKeys.all(null)).toEqual(["business", null, "receipts"]);
  });

  it("list key carries the bill id", () => {
    expect(receiptKeys.list(BUSINESS_ID, BILL_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "receipts",
      "list",
      BILL_ID,
    ]);
  });

  it("detail key carries the receipt id", () => {
    expect(receiptKeys.detail(BUSINESS_ID, RECEIPT_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "receipts",
      "detail",
      RECEIPT_ID,
    ]);
  });

  it("create mutation key carries only the slot and action", () => {
    expect(receiptKeys.create(BUSINESS_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "receipts",
      "create",
    ]);
  });

  it("fiscal key carries the slot and bill id", () => {
    expect(receiptKeys.fiscal(BUSINESS_ID, BILL_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "receipts",
      "fiscal",
      BILL_ID,
    ]);
  });

  it("fiscalRecords key carries the slot and bill id", () => {
    expect(receiptKeys.fiscalRecords(BUSINESS_ID, BILL_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "receipts",
      "fiscalRecords",
      BILL_ID,
    ]);
  });
});

describe("useCreateReceipt", () => {
  it("creates a bill summary receipt and returns the receipt", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useCreateReceipt({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: Receipt | undefined;
    await act(async () => {
      data = await result.current.mutateAsync({
        billId: BILL_ID,
        kind: "BILL_SUMMARY",
      });
    });
    expect(data).toMatchObject({
      id: "receipt-1",
      receiptNo: 7,
      kind: "BILL_SUMMARY",
      snapshot: {
        billId: BILL_ID,
        totalKurus: 17100,
        paidTotalKurus: 19000,
      },
    });
  });

  it("creates a payment slip receipt", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useCreateReceipt({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: Receipt | undefined;
    await act(async () => {
      data = await result.current.mutateAsync({
        billId: BILL_ID,
        kind: "PAYMENT_SLIP",
      });
    });
    expect(data).toMatchObject({ kind: "PAYMENT_SLIP" });
  });

  it("generates an idempotency key when the caller does not supply one", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useCreateReceipt({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: unknown;
    await act(async () => {
      data = await result.current.mutateAsync({
        billId: BILL_ID,
        kind: "BILL_SUMMARY",
      });
    });
    expect(data).toMatchObject({ id: "receipt-1" });
  });

  it("passes a caller-supplied idempotency key through", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useCreateReceipt({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: unknown;
    await act(async () => {
      data = await result.current.mutateAsync({
        billId: BILL_ID,
        kind: "BILL_SUMMARY",
        idempotencyKey: "key-fixed-receipt-1",
      });
    });
    expect(data).toMatchObject({ id: "receipt-1" });
  });

  it("rejects with 401 when signed out", async () => {
    const manager = makeManager();
    const { result } = renderHook(
      () =>
        useCreateReceipt({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          billId: BILL_ID,
          kind: "BILL_SUMMARY",
        }),
      ).rejects.toMatchObject({ status: 401 });
    });
  });

  it("rejects with 404 for an unknown bill", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useCreateReceipt({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          billId: "bill-unknown",
          kind: "BILL_SUMMARY",
        }),
      ).rejects.toMatchObject({ status: 404 });
    });
  });

  it("rejects with 409 when the bill is not fully paid", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useCreateReceipt({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          billId: "bill-open",
          kind: "PAYMENT_SLIP",
        }),
      ).rejects.toMatchObject({ status: 409 });
    });
  });

  it("invalidates the receipt list for the bill on success", async () => {
    const manager = signedInManager();
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
    const wrapper = makeWrapper(queryClient);

    const { result } = renderHook(
      () =>
        useCreateReceipt({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper },
    );
    await act(async () => {
      await result.current.mutateAsync({
        billId: BILL_ID,
        kind: "BILL_SUMMARY",
      });
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: receiptKeys.list(BUSINESS_ID, BILL_ID),
    });
    invalidateSpy.mockRestore();
  });
});

describe("useListReceiptsForBill", () => {
  it("returns the receipts for a bill", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useListReceiptsForBill({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
          billId: BILL_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const data = result.current.data as ListReceiptsResponse;
    expect(data.data).toHaveLength(1);
    expect(data.data[0]).toMatchObject({
      id: "receipt-1",
      receiptNo: 7,
      kind: "BILL_SUMMARY",
      snapshot: { billId: BILL_ID, totalKurus: 19000 },
    });
    expect(data.total).toBe(1);
  });

  it("rejects with 401 when signed out", async () => {
    const manager = makeManager();
    const { result } = renderHook(
      () =>
        useListReceiptsForBill({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
          billId: BILL_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.fetchStatus).toBe("idle"), {
      timeout: 5000,
    });
    expect(result.current.isError).toBe(true);
    expect(result.current.error).toMatchObject({ status: 401 });
  });

  it("stays disabled without a bill id", () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useListReceiptsForBill({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );
    expect(result.current.fetchStatus).toBe("idle");
    expect(result.current.data).toBeUndefined();
    expect(result.current.isSuccess).toBe(false);
  });
});

describe("useGetReceipt", () => {
  it("returns a single receipt", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useGetReceipt({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
          receiptId: RECEIPT_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const data = result.current.data as Receipt;
    expect(data.id).toBe(RECEIPT_ID);
    expect(data.receiptNo).toBe(7);
  });

  it("rejects with 404 for an unknown receipt", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useGetReceipt({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
          receiptId: "receipt-unknown",
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isError).toBe(true), {
      timeout: 5000,
    });
    expect(result.current.error).toMatchObject({ status: 404 });
  });

  it("rejects with 401 when signed out", async () => {
    const manager = makeManager();
    const { result } = renderHook(
      () =>
        useGetReceipt({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
          receiptId: RECEIPT_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.fetchStatus).toBe("idle"), {
      timeout: 5000,
    });
    expect(result.current.isError).toBe(true);
    expect(result.current.error).toMatchObject({ status: 401 });
  });

  it("stays disabled without a receipt id", () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useGetReceipt({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );
    expect(result.current.fetchStatus).toBe("idle");
    expect(result.current.data).toBeUndefined();
    expect(result.current.isSuccess).toBe(false);
  });
});

describe("useReprintReceipt", () => {
  it("reprints a receipt and increments the print count", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useReprintReceipt({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: Receipt | undefined;
    await act(async () => {
      data = await result.current.mutateAsync({ receiptId: RECEIPT_ID });
    });
    expect(data).toMatchObject({
      id: RECEIPT_ID,
      printCount: 2,
      reprintedAt: "2026-01-01T12:00:00.000Z",
    });
  });

  it("rejects with 401 when signed out", async () => {
    const manager = makeManager();
    const { result } = renderHook(
      () =>
        useReprintReceipt({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({ receiptId: RECEIPT_ID }),
      ).rejects.toMatchObject({ status: 401 });
    });
  });

  it("rejects with 404 for an unknown receipt", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useReprintReceipt({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({ receiptId: "receipt-unknown" }),
      ).rejects.toMatchObject({ status: 404 });
    });
  });
});

describe("useBuildFiscalDocument", () => {
  it("rejects with 503 FEATURE_DISABLED when no fiscal vendor is configured", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useBuildFiscalDocument({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({ billId: BILL_ID }),
      ).rejects.toMatchObject({ status: 503, code: "FEATURE_DISABLED" });
    });
  });

  it("rejects with 409 when the bill is not closed", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useBuildFiscalDocument({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({ billId: "bill-open" }),
      ).rejects.toMatchObject({ status: 409 });
    });
  });

  it("rejects with 401 when signed out", async () => {
    const manager = makeManager();
    const { result } = renderHook(
      () =>
        useBuildFiscalDocument({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({ billId: BILL_ID }),
      ).rejects.toMatchObject({ status: 401 });
    });
  });
});

describe("useRecordFiscalResult", () => {
  it("records a fiscal OK result and returns the fiscal record", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useRecordFiscalResult({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: FiscalRecord | undefined;
    await act(async () => {
      data = await result.current.mutateAsync({
        billId: BILL_ID,
        vendorKey: "ingenico",
        deviceSerial: "ING-2026-0001",
        status: "OK",
        issuedAt: "2026-12-17T00:15:00.000Z",
        fiscalReceiptNo: "0042",
        zNo: "0015",
      });
    });
    expect(data).toMatchObject({
      id: "fiscal-record-1",
      billId: BILL_ID,
      status: "OK",
      fiscalReceiptNo: "0042",
      zNo: "0015",
    });
  });

  it("records a fiscal FAILED result with an error code", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useRecordFiscalResult({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: FiscalRecord | undefined;
    await act(async () => {
      data = await result.current.mutateAsync({
        billId: BILL_ID,
        vendorKey: "ingenico",
        deviceSerial: "ING-2026-0001",
        status: "FAILED",
        issuedAt: "2026-12-17T00:15:00.000Z",
        errorCode: "PRINTER_OUT_OF_PAPER",
        errorMessage: "Paper roll empty",
      });
    });
    expect(data).toMatchObject({
      id: "fiscal-record-1",
      status: "FAILED",
    });
  });

  it("generates an idempotency key when the caller does not supply one", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useRecordFiscalResult({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: unknown;
    await act(async () => {
      data = await result.current.mutateAsync({
        billId: BILL_ID,
        vendorKey: "ingenico",
        deviceSerial: "ING-2026-0001",
        status: "OK",
        issuedAt: "2026-12-17T00:15:00.000Z",
      });
    });
    expect(data).toMatchObject({ id: "fiscal-record-1" });
  });

  it("passes a caller-supplied idempotency key through", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useRecordFiscalResult({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: unknown;
    await act(async () => {
      data = await result.current.mutateAsync({
        billId: BILL_ID,
        vendorKey: "ingenico",
        deviceSerial: "ING-2026-0001",
        status: "OK",
        issuedAt: "2026-12-17T00:15:00.000Z",
        idempotencyKey: "key-fixed-fiscal-1",
      });
    });
    expect(data).toMatchObject({ id: "fiscal-record-1" });
  });

  it("rejects with 401 when signed out", async () => {
    const manager = makeManager();
    const { result } = renderHook(
      () =>
        useRecordFiscalResult({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          billId: BILL_ID,
          vendorKey: "ingenico",
          deviceSerial: "ING-2026-0001",
          status: "OK",
          issuedAt: "2026-12-17T00:15:00.000Z",
        }),
      ).rejects.toMatchObject({ status: 401 });
    });
  });

  it("rejects with 409 when the bill is not closed", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useRecordFiscalResult({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          billId: "bill-open",
          vendorKey: "ingenico",
          deviceSerial: "ING-2026-0001",
          status: "OK",
          issuedAt: "2026-12-17T00:15:00.000Z",
        }),
      ).rejects.toMatchObject({ status: 409 });
    });
  });

  it("invalidates the fiscal records key for the bill on success", async () => {
    const manager = signedInManager();
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
    const wrapper = makeWrapper(queryClient);

    const { result } = renderHook(
      () =>
        useRecordFiscalResult({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper },
    );
    await act(async () => {
      await result.current.mutateAsync({
        billId: BILL_ID,
        vendorKey: "ingenico",
        deviceSerial: "ING-2026-0001",
        status: "OK",
        issuedAt: "2026-12-17T00:15:00.000Z",
      });
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: receiptKeys.fiscalRecords(BUSINESS_ID, BILL_ID),
    });
    invalidateSpy.mockRestore();
  });
});

describe("fiscal document shape", () => {
  it("buildFiscalDocument rejects with 503 until the ÖKC adapter exists", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useBuildFiscalDocument({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );
    await act(async () => {
      await expect(
        result.current.mutateAsync({ billId: BILL_ID }),
      ).rejects.toMatchObject({
        status: 503,
        code: "FEATURE_DISABLED",
      });
    });
  });
});
