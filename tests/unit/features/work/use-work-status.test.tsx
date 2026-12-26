// @vitest-environment jsdom
/* A closed business is an answer of one call, with the schedule of a refusal. */
import { createElement, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  msToNextMinute,
  useWorkStatus,
} from "@/features/work/hooks/use-work-status";
import { ApiError, type ApiClient } from "@/lib/api/client";
import type { SessionManager } from "@/lib/session/session";

const manager = {
  withSessionRetry: <T,>(request: () => Promise<T>) => request(),
  getAccessToken: () => "token",
} as unknown as SessionManager;

function clientFor(status: object): ApiClient {
  return {
    get: (path: string) =>
      path === "/v1/work-sessions/me"
        ? Promise.resolve(status)
        : Promise.reject(
            new ApiError({
              status: 403,
              code: "OUTSIDE_WORKING_HOURS",
              message: "closed",
              details: { startTime: "09:00", endTime: "23:40" },
            }),
          ),
  } as unknown as ApiClient;
}

function renderStatus(client: ApiClient) {
  const queryClient = new QueryClient();
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client: queryClient }, children);
  return renderHook(
    () => useWorkStatus({ businessId: "b1", enabled: true, client, manager }),
    { wrapper },
  );
}

describe("useWorkStatus", () => {
  it("reports outside hours with the schedule", async () => {
    const { result, unmount } = renderStatus(
      clientFor({ outsideWorkingHours: true, shiftNotStarted: false }),
    );
    await waitFor(() => expect(result.current.outside).toBe(true));
    expect(result.current.schedule).toMatchObject({ endTime: "23:40" });
    unmount();
  });

  it("reports that the shift has to be started", async () => {
    const { result, unmount } = renderStatus(
      clientFor({ outsideWorkingHours: false, shiftNotStarted: true }),
    );
    await waitFor(() => expect(result.current.shiftNotStarted).toBe(true));
    expect(result.current.outside).toBe(false);
    unmount();
  });

  it("waits until just past the next minute", () => {
    expect(msToNextMinute(30_000)).toBe(31_000);
    expect(msToNextMinute(0)).toBe(61_000);
  });
});
