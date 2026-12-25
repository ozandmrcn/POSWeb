// @vitest-environment jsdom
/* Outside working hours is an answer with the schedule, asked every minute. */
import { createElement, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  msToNextMinute,
  useWorkingHoursWatch,
} from "@/features/permissions/hooks/use-working-hours-watch";
import { ApiError, type ApiClient } from "@/lib/api/client";
import type { SessionManager } from "@/lib/session/session";

const manager = {
  withSessionRetry: <T,>(request: () => Promise<T>) => request(),
  getAccessToken: () => "token",
} as unknown as SessionManager;

const client = {
  get: () =>
    Promise.reject(
      new ApiError({
        status: 403,
        code: "OUTSIDE_WORKING_HOURS",
        message: "closed",
        details: { startTime: "09:00", endTime: "23:40" },
      }),
    ),
} as unknown as ApiClient;

describe("useWorkingHoursWatch", () => {
  it("reports the refusal with its schedule", async () => {
    const queryClient = new QueryClient();
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client: queryClient }, children);

    const { result, unmount } = renderHook(
      () =>
        useWorkingHoursWatch({
          businessId: "b1",
          enabled: true,
          client,
          manager,
        }),
      { wrapper },
    );

    await waitFor(() => expect(result.current.outside).toBe(true));
    expect(result.current.schedule).toMatchObject({ endTime: "23:40" });
    unmount();
    queryClient.clear();
  });

  it("waits until just past the next minute", () => {
    expect(msToNextMinute(30_000)).toBe(31_000);
    expect(msToNextMinute(0)).toBe(61_000);
  });
});
