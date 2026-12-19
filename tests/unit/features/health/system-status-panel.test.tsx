// @vitest-environment jsdom
/* Shared dashboard/settings status panel tests cover healthy and offline states. */
import { cleanup, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import enMessages from "../../../../messages/en.json";
import { SystemStatusPanel } from "@/features/health/components/system-status-panel";

const healthMock = vi.hoisted(() => vi.fn());
const realtimeMock = vi.hoisted(() => vi.fn());

vi.mock("@/features/health/hooks/use-health-check", () => ({
  useHealthCheck: healthMock,
}));
vi.mock("@/features/bills/realtime-status", () => ({
  useRealtimeStatus: realtimeMock,
}));
vi.mock("@/features/auth/hooks/use-me", () => ({
  useMe: () => ({
    data: {
      userName: "Ayşe Yılmaz",
      businessName: "Cafe Mavi",
    },
  }),
}));

function renderPanel(compact = false) {
  return render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <SystemStatusPanel compact={compact} />
    </NextIntlClientProvider>,
  );
}

describe("SystemStatusPanel", () => {
  afterEach(() => {
    cleanup();
    vi.resetAllMocks();
  });

  it("shows backend and realtime as connected", () => {
    healthMock.mockReturnValue({
      isPending: false,
      isSuccess: true,
      isError: false,
      isFetching: false,
      dataUpdatedAt: Date.parse("2026-12-18T12:00:00.000Z"),
      errorUpdatedAt: 0,
      refetch: vi.fn(),
    });
    realtimeMock.mockReturnValue("connected");

    renderPanel();

    expect(screen.getByText("Server active")).not.toBeNull();
    expect(screen.getByText("Ayşe Yılmaz")).not.toBeNull();
    expect(screen.getByText("Cafe Mavi")).not.toBeNull();
    expect(screen.getByText("Active")).not.toBeNull();
    expect(
      screen.getByTestId("system-status-state").getAttribute("data-state"),
    ).toBe("online");
  });

  it("keeps all service details visible in the compact mobile card", () => {
    healthMock.mockReturnValue({
      isPending: false,
      isSuccess: true,
      isError: false,
      isFetching: false,
      dataUpdatedAt: Date.parse("2026-12-18T12:00:00.000Z"),
      errorUpdatedAt: 0,
      refetch: vi.fn(),
    });
    realtimeMock.mockReturnValue("connected");

    renderPanel(true);

    expect(screen.getByText("Connected user")).not.toBeNull();
    expect(screen.getByText("Active business")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Sync" })).not.toBeNull();
  });

  it("shows the backend as unavailable after a failed health check", () => {
    healthMock.mockReturnValue({
      isPending: false,
      isSuccess: false,
      isError: true,
      isFetching: false,
      dataUpdatedAt: 0,
      errorUpdatedAt: Date.parse("2026-12-18T12:00:00.000Z"),
      refetch: vi.fn(),
    });
    realtimeMock.mockReturnValue("disconnected");

    renderPanel();

    expect(screen.getByText("Server unavailable")).not.toBeNull();
    expect(screen.getByText("Not connected")).not.toBeNull();
    expect(
      screen.getByTestId("system-status-state").getAttribute("data-state"),
    ).toBe("offline");
  });
});
