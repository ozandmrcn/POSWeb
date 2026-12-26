// @vitest-environment jsdom
/*
 * Share-code hook tests (Web PLAN 27.1). MSW exercises the real API client
 * path against `/v1/share-codes/{export,preview,import}` and verifies the
 * request payloads and the import idempotency key header.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient } from "@/lib/api/client";
import { createQueryClient } from "@/lib/query/create-query-client";
import { SessionManager } from "@/lib/session/session";
import { useExportShareCode } from "@/features/share-codes/hooks/use-export-share-code";
import { usePreviewShareCode } from "@/features/share-codes/hooks/use-preview-share-code";
import { useImportShareCode } from "@/features/share-codes/hooks/use-import-share-code";
import { server } from "../../api/server";

const BUSINESS_ID = "business-1";

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function signedInManager() {
  const manager = new SessionManager({
    locks: null,
    channelFactory: null,
    refreshFn: async () => null,
    logoutFn: async () => undefined,
  });
  manager.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
  return manager;
}

function createWrapper() {
  const queryClient = createQueryClient();
  return function TestWrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

const wrapper = createWrapper();

function options() {
  const manager = signedInManager();
  return {
    manager,
    client: createApiClient({
      baseUrl: "http://localhost:3000",
      getAccessToken: () => manager.getAccessToken(),
    }),
    businessId: BUSINESS_ID,
  };
}

describe("share code hooks", () => {
  it("exports a table code", async () => {
    const { result } = renderHook(() => useExportShareCode(options()), {
      wrapper,
    });
    await waitFor(() => expect(result.current.isIdle).toBe(true));

    await act(async () => {
      await result.current.mutateAsync({ kind: "tables" });
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.kind).toBe("tables");
  });

  it("previews a code", async () => {
    const { result } = renderHook(() => usePreviewShareCode(options()), {
      wrapper,
    });
    await waitFor(() => expect(result.current.isIdle).toBe(true));

    await act(async () => {
      await result.current.mutateAsync({
        expectedKind: "tables",
        code: "tables-v1-EXPORT",
      });
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.items).toHaveLength(1);
  });

  it("imports with an idempotency key", async () => {
    const { result } = renderHook(
      () =>
        useImportShareCode(options(), [["business", BUSINESS_ID, "tables"]]),
      { wrapper },
    );
    await waitFor(() => expect(result.current.isIdle).toBe(true));

    await act(async () => {
      await result.current.mutateAsync({
        input: {
          expectedKind: "tables",
          code: "tables-v1-EXPORT",
          conflictStrategy: "SKIP_EXISTING",
        },
        idempotencyKey: "idem-123",
      });
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.createdCount).toBe(1);
  });
});
