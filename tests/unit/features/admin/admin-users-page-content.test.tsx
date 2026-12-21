// @vitest-environment jsdom
/*
 * Admin user administration workspace tests (Web PLAN 9R.3).
 */
import { QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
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
import { http, HttpResponse } from "msw";
import enMessages from "../../../../messages/en.json";
import { createQueryClient } from "@/lib/query/create-query-client";
import {
  createAuthenticatedClient,
  SessionManager,
} from "@/lib/session/session";
import { AdminUsersPageContent } from "@/features/admin/components/admin-users-page-content";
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
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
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

function renderPage() {
  const queryClient = createQueryClient();
  const manager = makeAuthedManager();
  const client = createAuthenticatedClient(manager);
  return render(
    <NextIntlClientProvider locale="en" messages={enMessages as never}>
      <QueryClientProvider client={queryClient}>
        <AdminUsersPageContent client={client} manager={manager} />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

const activeRosterDetail = {
  businessId: "biz-1",
  businessName: "Cafe Mavi",
  status: "ACTIVE",
  closedAt: null,
  members: [
    {
      userId: "u-1",
      userName: "Ayse Yilmaz",
      userEmail: "owner@cafemavi.com",
      role: "OWNER",
      isActive: true,
    },
    {
      userId: "u-2",
      userName: "Mehmet Demir",
      userEmail: "waiter@cafemavi.com",
      role: "WAITER",
      isActive: true,
    },
  ],
};

describe("AdminUsersPageContent", () => {
  it("loads businesses, shows selected roster, protects owner row, creates user and shows one-time password", async () => {
    server.use(
      http.get(
        "http://localhost:3000/v1/admin/businesses/:businessId",
        ({ request }) => {
          if (!request.headers.get("authorization"))
            return HttpResponse.json(
              { error: { code: "UNAUTHORIZED", message: "Missing token." } },
              { status: 401 },
            );
          return HttpResponse.json(activeRosterDetail);
        },
      ),
    );

    renderPage();

    await waitFor(() => {
      expect(screen.getByRole("option", { name: "Cafe Mavi" })).toBeTruthy();
    });

    fireEvent.change(screen.getByLabelText("Business"), {
      target: { value: "biz-1" },
    });

    await waitFor(() => {
      expect(screen.getAllByText("Ayse Yilmaz").length).toBeGreaterThan(0);
    });

    // ResponsiveTable renders mobile+desktop rows; owner row must never show deactivate.
    const deactivateButtons = screen.getAllByRole("button", {
      name: "Deactivate",
    });
    expect(deactivateButtons.length).toBeGreaterThan(0);
    // All deactivate buttons correspond to the waiter (non-owner, active) row only.
    expect(
      screen.queryByRole("button", { name: "Deactivate Ayse Yilmaz" }),
    ).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Create user" }));
    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "New Cashier" },
    });
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "cashier@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Reason"), {
      target: { value: "Staffing change" },
    });

    const dialog = screen.getByRole("dialog");
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Create user" }),
    );

    await waitFor(() => {
      expect(screen.getByText("Temp-Only-123!")).toBeTruthy();
    });
    expect(screen.getByText("Temporary password")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    await waitFor(() => {
      expect(screen.queryByText("Temp-Only-123!")).toBeNull();
    });
  });

  it("deactivates a selected member with a required reason", async () => {
    server.use(
      http.get(
        "http://localhost:3000/v1/admin/businesses/:businessId",
        ({ request }) => {
          if (!request.headers.get("authorization"))
            return HttpResponse.json(
              { error: { code: "UNAUTHORIZED", message: "Missing token." } },
              { status: 401 },
            );
          return HttpResponse.json(activeRosterDetail);
        },
      ),
    );

    renderPage();

    await waitFor(() => {
      expect(screen.getByRole("option", { name: "Cafe Mavi" })).toBeTruthy();
    });
    fireEvent.change(screen.getByLabelText("Business"), {
      target: { value: "biz-1" },
    });
    await waitFor(() => {
      expect(screen.getAllByText("Ayse Yilmaz").length).toBeGreaterThan(0);
    });

    fireEvent.click(screen.getAllByRole("button", { name: "Deactivate" })[0]);
    const dialog = screen.getByRole("dialog");
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Confirm deactivation" }),
    );
    expect(
      screen.getByText(
        "Enter a valid name, email, role and a reason between 1 and 500 characters.",
      ),
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Reason"), {
      target: { value: "Left business" },
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Confirm deactivation" }),
    );

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });
});
