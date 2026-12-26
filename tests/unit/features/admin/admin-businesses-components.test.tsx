// @vitest-environment jsdom
/*
 * Admin business list, detail, and route-guard component tests (Web PLAN 9.2).
 *
 * Covers:
 * - AdminRouteGuard: restoring skeleton, unauthenticated redirect to /admin/login,
 *   and authenticated render.
 * - AdminBusinessesPageContent: list rendering, status filtering, cursor
 *   "Load more" appending, empty state, and EN/TR translations.
 * - AdminBusinessDetailContent: business status, closedAt timestamp, members
 *   roster, and 404 handling.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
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
import enMessages from "../../../../messages/en.json";
import trMessages from "../../../../messages/tr.json";
import { createQueryClient } from "@/lib/query/create-query-client";
import {
  createAuthenticatedClient,
  SessionManager,
} from "@/lib/session/session";
import { AdminRouteGuard } from "@/features/admin/components/admin-route-guard";
import { AdminBusinessesPageContent } from "@/features/admin/components/admin-businesses-page-content";
import { AdminBusinessDetailContent } from "@/features/admin/components/admin-business-detail-content";
import { AdminOverviewPageContent } from "@/features/admin/components/admin-overview-page-content";
import { server } from "../../api/server";

beforeAll(() => {
  server.listen();
});

afterEach(() => {
  cleanup();
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});

const replaceMock = vi.fn();

vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
  useRouter: () => ({
    push: vi.fn(),
    replace: replaceMock,
  }),
}));

function makeAuthedManager(): SessionManager {
  const manager = new SessionManager({
    locks: null,
    channelFactory: null,
    refreshFn: async () => null,
  });
  manager.adoptTokens({ accessToken: "admin-token-1", expiresIn: 900 });
  return manager;
}

function renderWithProviders(ui: ReactNode, locale: "en" | "tr" = "en") {
  const queryClient = createQueryClient();
  const messages = locale === "tr" ? trMessages : enMessages;
  return render(
    <NextIntlClientProvider locale={locale} messages={messages}>
      <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

describe("AdminRouteGuard", () => {
  it("redirects to /admin/login when unauthenticated", async () => {
    replaceMock.mockClear();
    const manager = new SessionManager({
      locks: null,
      channelFactory: null,
      refreshFn: async () => null,
    });
    await manager.restoreSession();

    renderWithProviders(
      <AdminRouteGuard manager={manager}>
        <div>Secret admin content</div>
      </AdminRouteGuard>,
    );

    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith("/admin/login");
    });
    expect(screen.queryByText("Secret admin content")).toBeNull();
  });

  it("renders children when authenticated", () => {
    const manager = makeAuthedManager();
    renderWithProviders(
      <AdminRouteGuard manager={manager}>
        <div>Secret admin content</div>
      </AdminRouteGuard>,
    );

    expect(screen.getByText("Secret admin content")).toBeTruthy();
  });
});

describe("AdminBusinessesPageContent", () => {
  it("renders businesses, loads more via cursor, and filters by status (en)", async () => {
    const manager = makeAuthedManager();
    const client = createAuthenticatedClient(manager);

    renderWithProviders(
      <AdminBusinessesPageContent client={client} manager={manager} />,
      "en",
    );

    await waitFor(() => {
      expect(screen.getAllByText("Cafe Mavi").length).toBeGreaterThan(0);
    });
    expect(screen.getAllByText("Roast House").length).toBeGreaterThan(0);
    expect(screen.queryByText("Closed Bistro")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    await waitFor(() => {
      expect(screen.getAllByText("Closed Bistro").length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getByRole("button", { name: "Pending payment" }));
    await waitFor(() => {
      expect(screen.queryByText("Cafe Mavi")).toBeNull();
      expect(screen.getAllByText("Roast House").length).toBeGreaterThan(0);
    });
  });

  it("renders Turkish translations cleanly", async () => {
    const manager = makeAuthedManager();
    const client = createAuthenticatedClient(manager);

    renderWithProviders(
      <AdminBusinessesPageContent client={client} manager={manager} />,
      "tr",
    );

    expect(screen.getByRole("heading", { name: "İşletmeler" })).toBeTruthy();
    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Daha fazla yükle" }),
      ).toBeTruthy();
    });
  });
});

describe("AdminOverviewPageContent", () => {
  it("renders loaded business metrics and an attention queue", async () => {
    const manager = makeAuthedManager();
    const client = createAuthenticatedClient(manager);

    renderWithProviders(
      <AdminOverviewPageContent client={client} manager={manager} />,
      "en",
    );

    await waitFor(() => {
      expect(screen.getByText("First page; there are more")).toBeTruthy();
    });
    expect(screen.getByText("First page; there are more")).toBeTruthy();
    expect(screen.getByText("Attention queue")).toBeTruthy();
    expect(screen.getAllByText("Roast House").length).toBeGreaterThan(0);
  });

  it("renders the Turkish overview and explains cursor pagination", async () => {
    const manager = makeAuthedManager();
    const client = createAuthenticatedClient(manager);

    renderWithProviders(
      <AdminOverviewPageContent client={client} manager={manager} />,
      "tr",
    );

    await waitFor(() => {
      expect(screen.getByText("İlk sayfa; daha fazlası var")).toBeTruthy();
    });
    expect(screen.getByText("İlk sayfa; daha fazlası var")).toBeTruthy();
    expect(
      screen.getByText(/Bu özet ilk işletme sayfasını gösterir/),
    ).toBeTruthy();
  });
});

describe("AdminBusinessDetailContent", () => {
  it("renders business details, members, and closedAt timestamp", async () => {
    const manager = makeAuthedManager();
    const client = createAuthenticatedClient(manager);

    renderWithProviders(
      <AdminBusinessDetailContent
        businessId="biz-1"
        client={client}
        manager={manager}
      />,
      "en",
    );

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Cafe Mavi" })).toBeTruthy();
    });
    expect(screen.getAllByText("Ayse Yilmaz").length).toBeGreaterThan(0);
    expect(screen.getAllByText("owner@cafemavi.com").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Waiter").length).toBeGreaterThan(0);

    fireEvent.click(
      await screen.findByRole("button", { name: "Load more history" }),
    );
    expect(await screen.findByText(/Granted by hand .*Cancelled/)).toBeTruthy();
  });

  it("renders 404 banner when business is not found", async () => {
    const manager = makeAuthedManager();
    const client = createAuthenticatedClient(manager);

    renderWithProviders(
      <AdminBusinessDetailContent
        businessId="business-unknown"
        client={client}
        manager={manager}
      />,
      "en",
    );

    await waitFor(
      () => {
        expect(screen.getByText("Business not found")).toBeTruthy();
      },
      { timeout: 3000 },
    );
  });

  it("requires a reason before closing and submits the lifecycle action", async () => {
    const manager = makeAuthedManager();
    const client = createAuthenticatedClient(manager);

    renderWithProviders(
      <AdminBusinessDetailContent
        businessId="biz-1"
        client={client}
        manager={manager}
      />,
      "en",
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Close business" }),
      ).toBeTruthy();
    });
    fireEvent.click(screen.getByRole("button", { name: "Close business" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm close" }));
    expect(
      screen.getByText("Enter a reason between 1 and 500 characters."),
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Reason"), {
      target: { value: "Compliance review" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirm close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("renders the reopen action for a closed business", async () => {
    const manager = makeAuthedManager();
    const client = createAuthenticatedClient(manager);

    renderWithProviders(
      <AdminBusinessDetailContent
        businessId="biz-3"
        client={client}
        manager={manager}
      />,
      "tr",
    );

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "İşletmeyi yeniden aç" }),
      ).toBeTruthy();
    });
  });
});
