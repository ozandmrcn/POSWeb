// @vitest-environment jsdom
/*
 * Invoice / e-Document hook tests (Web PLAN 3.1o). Rendered with Testing
 * Library + MSW (tests/unit/api/handlers.ts): every invoice hook runs
 * against the backend mocks with the session-authenticated client. Money
 * stays integer kurus. Shapes come from `docs/openapi.json`.
 *
 * Contract note: `POST /v1/bills/{billId}/invoices` and the retry endpoint
 * answer `503 FEATURE_DISABLED` until backend Phase 14.0 configures an
 * e-Document integrator; those states are covered here.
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
  CreateInvoiceRequest,
  InvoiceRequest,
  ListInvoiceRequestsResponse,
} from "@/lib/api/types";
import { invoiceKeys } from "@/features/invoices/keys";
import { useCreateInvoiceRequest } from "@/features/invoices/hooks/use-create-invoice-request";
import { useGetInvoiceRequest } from "@/features/invoices/hooks/use-get-invoice-request";
import { useListInvoiceRequests } from "@/features/invoices/hooks/use-list-invoice-requests";
import { useRetryInvoiceRequest } from "@/features/invoices/hooks/use-retry-invoice-request";
import { createQueryClient } from "@/lib/query/create-query-client";
import { SessionManager } from "@/lib/session/session";
import { server } from "../../api/server";

const API_BASE = "http://localhost:3000";
const BUSINESS_ID = "business-1";
const BILL_ID = "bill-1";
const INVOICE_ID = "invoice-1";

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

describe("invoiceKeys", () => {
  it("stays under the tenant prefix with the business slot", () => {
    expect(invoiceKeys.all(BUSINESS_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "invoices",
    ]);
    expect(invoiceKeys.all(null)).toEqual(["business", null, "invoices"]);
  });

  it("list key carries the bill id", () => {
    expect(invoiceKeys.list(BUSINESS_ID, BILL_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "invoices",
      "list",
      BILL_ID,
    ]);
  });

  it("detail key carries the invoice id", () => {
    expect(invoiceKeys.detail(BUSINESS_ID, INVOICE_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "invoices",
      "detail",
      INVOICE_ID,
    ]);
  });

  it("create mutation key carries only the slot and action", () => {
    expect(invoiceKeys.create(BUSINESS_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "invoices",
      "create",
    ]);
  });

  it("retry key carries the slot, action and invoice id", () => {
    expect(invoiceKeys.retry(BUSINESS_ID, INVOICE_ID)).toEqual([
      "business",
      BUSINESS_ID,
      "invoices",
      "retry",
      INVOICE_ID,
    ]);
  });
});

describe("useCreateInvoiceRequest", () => {
  it("creates an invoice request for a closed bill and returns it", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useCreateInvoiceRequest({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: InvoiceRequest | undefined;
    await act(async () => {
      data = await result.current.mutateAsync({
        billId: BILL_ID,
        body: { buyer: { name: "Ayse Yilmaz" }, documentType: "E_ARCHIVE" },
      });
    });
    expect(data).toMatchObject({
      id: INVOICE_ID,
      billId: BILL_ID,
      documentType: "E_ARCHIVE",
      status: "QUEUED",
      buyer: { name: "Ayse Yilmaz" },
    });
  });

  it("generates an idempotency key when the caller does not supply one", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useCreateInvoiceRequest({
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
        body: { buyer: { name: "Ayse Yilmaz" }, documentType: "E_ARCHIVE" },
      });
    });
    expect(data).toMatchObject({ id: INVOICE_ID });
  });

  it("passes a caller-supplied idempotency key through", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useCreateInvoiceRequest({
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
        body: { buyer: { name: "Ayse Yilmaz" }, documentType: "E_ARCHIVE" },
        idempotencyKey: "key-fixed-invoice-1",
      });
    });
    expect(data).toMatchObject({ id: INVOICE_ID });
  });

  it("rejects with 401 when signed out", async () => {
    const manager = makeManager();
    const { result } = renderHook(
      () =>
        useCreateInvoiceRequest({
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
          body: { buyer: { name: "Ayse Yilmaz" }, documentType: "E_ARCHIVE" },
        }),
      ).rejects.toMatchObject({ status: 401 });
    });
  });

  it("rejects with 404 for an unknown bill", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useCreateInvoiceRequest({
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
          body: { buyer: { name: "Ayse Yilmaz" }, documentType: "E_ARCHIVE" },
        }),
      ).rejects.toMatchObject({ status: 404 });
    });
  });

  it("rejects with 409 when the bill is not closed", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useCreateInvoiceRequest({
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
          body: { buyer: { name: "Ayse Yilmaz" }, documentType: "E_ARCHIVE" },
        }),
      ).rejects.toMatchObject({ status: 409 });
    });
  });

  it("rejects with 503 FEATURE_DISABLED when the e-Document integrator is not configured", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useCreateInvoiceRequest({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          billId: "bill-unavailable",
          body: { buyer: { name: "Ayse Yilmaz" }, documentType: "E_ARCHIVE" },
        }),
      ).rejects.toMatchObject({ status: 503, code: "FEATURE_DISABLED" });
    });
  });

  it("rejects with 400 when the buyer name is missing", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useCreateInvoiceRequest({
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
          body: {} as CreateInvoiceRequest,
        }),
      ).rejects.toMatchObject({ status: 400 });
    });
  });

  it("invalidates the invoice list for the bill on success", async () => {
    const manager = signedInManager();
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
    const wrapper = makeWrapper(queryClient);

    const { result } = renderHook(
      () =>
        useCreateInvoiceRequest({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper },
    );
    await act(async () => {
      await result.current.mutateAsync({
        billId: BILL_ID,
        body: { buyer: { name: "Ayse Yilmaz" }, documentType: "E_ARCHIVE" },
      });
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: invoiceKeys.list(BUSINESS_ID, BILL_ID),
    });
    invalidateSpy.mockRestore();
  });
});

describe("useListInvoiceRequests", () => {
  it("returns the invoice requests for a bill", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useListInvoiceRequests({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
          billId: BILL_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const data = result.current.data as ListInvoiceRequestsResponse;
    expect(data.data).toHaveLength(1);
    expect(data.data[0]).toMatchObject({
      id: INVOICE_ID,
      billId: BILL_ID,
      status: "QUEUED",
    });
  });

  it("rejects with 401 when signed out", async () => {
    const manager = makeManager();
    const { result } = renderHook(
      () =>
        useListInvoiceRequests({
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

  it("rejects with 404 for an unknown bill", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useListInvoiceRequests({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
          billId: "bill-unknown",
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isError).toBe(true), {
      timeout: 5000,
    });
    expect(result.current.error).toMatchObject({ status: 404 });
  });

  it("stays disabled without a bill id", () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useListInvoiceRequests({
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

describe("useGetInvoiceRequest", () => {
  it("returns a single invoice request", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useGetInvoiceRequest({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
          billId: BILL_ID,
          invoiceId: INVOICE_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const data = result.current.data as InvoiceRequest;
    expect(data.id).toBe(INVOICE_ID);
    expect(data.billId).toBe(BILL_ID);
  });

  it("rejects with 404 for an unknown invoice", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useGetInvoiceRequest({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
          billId: BILL_ID,
          invoiceId: "invoice-unknown",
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
        useGetInvoiceRequest({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
          billId: BILL_ID,
          invoiceId: INVOICE_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await waitFor(() => expect(result.current.fetchStatus).toBe("idle"), {
      timeout: 5000,
    });
    expect(result.current.isError).toBe(true);
    expect(result.current.error).toMatchObject({ status: 401 });
  });

  it("stays disabled without an invoice id", () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useGetInvoiceRequest({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
          billId: BILL_ID,
        }),
      { wrapper: makeWrapper() },
    );
    expect(result.current.fetchStatus).toBe("idle");
    expect(result.current.data).toBeUndefined();
    expect(result.current.isSuccess).toBe(false);
  });
});

describe("useRetryInvoiceRequest", () => {
  it("retries a FAILED invoice request and returns it", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useRetryInvoiceRequest({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    let data: InvoiceRequest | undefined;
    await act(async () => {
      data = await result.current.mutateAsync({
        billId: BILL_ID,
        invoiceId: INVOICE_ID,
      });
    });
    expect(data).toMatchObject({
      id: INVOICE_ID,
      status: "QUEUED",
    });
  });

  it("generates an idempotency key when the caller does not supply one", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useRetryInvoiceRequest({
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
        invoiceId: INVOICE_ID,
      });
    });
    expect(data).toMatchObject({ id: INVOICE_ID });
  });

  it("passes a caller-supplied idempotency key through", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useRetryInvoiceRequest({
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
        invoiceId: INVOICE_ID,
        idempotencyKey: "key-fixed-retry-1",
      });
    });
    expect(data).toMatchObject({ id: INVOICE_ID });
  });

  it("rejects with 401 when signed out", async () => {
    const manager = makeManager();
    const { result } = renderHook(
      () =>
        useRetryInvoiceRequest({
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
          invoiceId: INVOICE_ID,
        }),
      ).rejects.toMatchObject({ status: 401 });
    });
  });

  it("rejects with 409 when the invoice is not retryable", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useRetryInvoiceRequest({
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
          invoiceId: "invoice-not-retryable",
        }),
      ).rejects.toMatchObject({ status: 409 });
    });
  });

  it("rejects with 503 FEATURE_DISABLED when the e-Document integrator is not configured", async () => {
    const manager = signedInManager();
    const { result } = renderHook(
      () =>
        useRetryInvoiceRequest({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper: makeWrapper() },
    );

    await act(async () => {
      await expect(
        result.current.mutateAsync({
          billId: "bill-unavailable",
          invoiceId: INVOICE_ID,
        }),
      ).rejects.toMatchObject({ status: 503, code: "FEATURE_DISABLED" });
    });
  });

  it("invalidates the invoice detail and list for the bill on success", async () => {
    const manager = signedInManager();
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, "invalidateQueries");
    const wrapper = makeWrapper(queryClient);

    const { result } = renderHook(
      () =>
        useRetryInvoiceRequest({
          client: authenticatedClient(manager),
          manager,
          businessId: BUSINESS_ID,
        }),
      { wrapper },
    );
    await act(async () => {
      await result.current.mutateAsync({
        billId: BILL_ID,
        invoiceId: INVOICE_ID,
      });
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: invoiceKeys.detail(BUSINESS_ID, INVOICE_ID),
    });
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: invoiceKeys.list(BUSINESS_ID, BILL_ID),
    });
    invalidateSpy.mockRestore();
  });
});
