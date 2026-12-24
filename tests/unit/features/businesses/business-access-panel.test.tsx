// @vitest-environment jsdom
/*
 * Business workspace UI tests (Web PLAN 3.4). The panel is rendered in both
 * the claim-less and multi-business states; MSW remains the API boundary.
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
import { http, HttpResponse } from "msw";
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
import { BusinessAccessPanel } from "@/features/businesses/components/business-access-panel";
import { createQueryClient } from "@/lib/query/create-query-client";
import { session } from "@/lib/session/session";
import { server } from "../../api/server";

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/signed-in",
  Link: ({ children }: { children: ReactNode }) => <span>{children}</span>,
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));

const API_BASE = "http://localhost:3000";

vi.stubEnv("NEXT_PUBLIC_API_URL", API_BASE);

beforeAll(() => server.listen());
afterEach(() => {
  cleanup();
  server.resetHandlers();
  session.clearSession({ broadcast: false });
});
afterAll(() => {
  server.close();
  vi.unstubAllEnvs();
});

function renderPanel() {
  return render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <QueryClientProvider client={createQueryClient()}>
        <BusinessAccessPanel />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

describe("BusinessAccessPanel", () => {
  it("offers first-business creation for a claim-less account", async () => {
    server.use(
      http.get(`${API_BASE}/v1/businesses`, () =>
        HttpResponse.json({
          data: [],
          meta: { nextCursor: null, hasMore: false },
        }),
      ),
      http.get(`${API_BASE}/v1/auth/me`, () =>
        HttpResponse.json({
          userId: "user-1",
          userName: "Test User",
          userEmail: "user@example.test",
          userRole: null,
          businessId: null,
          businessName: null,
          businessStatus: null,
          accessEndsAt: null,
          activeSessionId: "session-1",
          avatarUrl: null,
          defaultAvatarId: null,
        }),
      ),
    );
    session.adoptTokens({ accessToken: "claimless-access", expiresIn: 900 });

    renderPanel();

    expect(
      await screen.findByRole("heading", {
        name: "Create your first business",
      }),
    ).toBeTruthy();
    expect(screen.getByLabelText("Business name")).toBeTruthy();
    expect(screen.getByText("Join with an invite")).toBeTruthy();
  });

  it("shows business workspaces when the account has memberships", async () => {
    session.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
    server.use(
      http.get(`${API_BASE}/v1/auth/me`, () =>
        HttpResponse.json({
          userId: "user-1",
          userName: "Test User",
          userEmail: "user@example.test",
          userRole: "OWNER",
          businessId: "biz-1",
          businessName: "Cafe Yesil",
          businessStatus: "ACTIVE",
          accessEndsAt: null,
          activeSessionId: "session-1",
          avatarUrl: null,
          defaultAvatarId: null,
          memberships: [
            {
              businessId: "biz-1",
              businessName: "Cafe Yesil",
              role: "OWNER",
              status: "ACTIVE",
            },
            {
              businessId: "biz-2",
              businessName: "Cafe Mavi",
              role: "OWNER",
              status: "ACTIVE",
            },
          ],
        }),
      ),
    );

    renderPanel();

    expect(
      await screen.findByRole("heading", {
        name: "Choose your active business",
      }),
    ).toBeTruthy();
    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Cafe Yesil/ })).toBeTruthy();
      expect(screen.getByRole("tab", { name: /Corporate \(1\)/ })).toBeTruthy();
      expect(screen.getByRole("tab", { name: /Employee \(1\)/ })).toBeTruthy();
    });
    fireEvent.click(screen.getByRole("tab", { name: /Employee \(1\)/ }));
    expect(screen.getByRole("button", { name: /Cafe Mavi/ })).toBeTruthy();
    expect(screen.getByText("Cashier")).toBeTruthy();
    expect(screen.getByText("Join with an invite")).toBeTruthy();
  });
});
