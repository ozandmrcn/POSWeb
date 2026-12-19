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

function renderPanel(compact = false, indicatorsOnly = false) {
  return render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <SystemStatusPanel compact={compact} indicatorsOnly={indicatorsOnly} />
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

    expect(screen.getByText("Server")).not.toBeNull();
    expect(screen.getByText("Ayşe Yılmaz")).not.toBeNull();
    expect(screen.getByText("Cafe Mavi")).not.toBeNull();
    expect(screen.getAllByText("Realtime updates").length).toBeGreaterThan(0);
    expect(
      screen.getByTestId("system-status-state").getAttribute("data-state"),
    ).toBe("online");
  });

  it("renders dashboard indicators without the service card", () => {
    healthMock.mockReturnValue({
      isPending: false,
      isSuccess: true,
      isError: false,
      isFetching: false,
      dataUpdatedAt: Date.now(),
      errorUpdatedAt: 0,
      refetch: vi.fn(),
    });
    realtimeMock.mockReturnValue("connected");

    renderPanel(false, true);

    expect(screen.getByLabelText("System status")).not.toBeNull();
    expect(screen.queryByText("Live services")).toBeNull();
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
    expect(screen.queryByRole("button", { name: "Sync" })).toBeNull();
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

    expect(screen.getByTestId("system-status-state")).not.toBeNull();
    expect(
      screen.getByTestId("system-status-state").getAttribute("data-state"),
    ).toBe("offline");
  });
});
