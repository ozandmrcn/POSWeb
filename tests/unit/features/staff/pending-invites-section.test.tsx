// @vitest-environment jsdom
/*
 * Pending invites section tests (Phase 19.3, backend 20.4):
 * list states (loading, empty, error + retry), pagination (load more),
 * cancel confirmation, cancelling the invite shown on the share card,
 * 409 already used, read-only business, and mobile/desktop layouts.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { NextIntlClientProvider } from "next-intl";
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
import { PendingInvitesSection } from "@/features/staff/components/pending-invites-section";
import { createQueryClient } from "@/lib/query/create-query-client";
import { session } from "@/lib/session/session";
import { server } from "../../api/server";

const API_BASE = "http://localhost:3000";
const BUSINESS_ID = "01950000-0000-7000-8000-000000000001";

function renderSection(
  props: Partial<React.ComponentProps<typeof PendingInvitesSection>> = {},
) {
  const onInviteCancelled = vi.fn();
  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({ queries: { retry: false } });
  const view = render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <QueryClientProvider client={queryClient}>
        <PendingInvitesSection
          businessId={BUSINESS_ID}
          activeInviteId={null}
          onInviteCancelled={onInviteCancelled}
          {...props}
        />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
  return { ...view, onInviteCancelled, queryClient };
}

beforeAll(() => {
  vi.stubEnv("NEXT_PUBLIC_API_URL", API_BASE);
  session.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
  server.listen();
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => {
  server.close();
  session.clearSession({ broadcast: false });
  vi.unstubAllEnvs();
});

describe("PendingInvitesSection", () => {
  it("shows empty state when no pending invites exist", async () => {
    server.use(
      http.get(`${API_BASE}/v1/staff-invites`, () =>
        HttpResponse.json({
          data: [],
          meta: { nextCursor: null, hasMore: false },
        }),
      ),
    );
    renderSection();
    expect(
      await screen.findByText("No pending invites right now."),
    ).toBeTruthy();
    expect(screen.getByText(/Codes cannot be shown again/)).toBeTruthy();
  });

  it("shows error state and retries on demand", async () => {
    let attempts = 0;
    server.use(
      http.get(`${API_BASE}/v1/staff-invites`, () => {
        attempts += 1;
        if (attempts === 1) {
          return HttpResponse.json(
            { error: { code: "INTERNAL_ERROR", message: "boom" } },
            { status: 500 },
          );
        }
        return HttpResponse.json({
          data: [
            {
              id: "inv-1",
              role: "CASHIER",
              createdAt: "2026-12-20T10:00:00.000Z",
              expiresAt: "2026-12-27T10:00:00.000Z",
              createdByName: "Ayse Yilmaz",
            },
          ],
          meta: { nextCursor: null, hasMore: false },
        });
      }),
    );
    renderSection();
    expect(
      await screen.findByText("Could not load pending invites."),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect((await screen.findAllByText("Ayse Yilmaz")).length).toBeGreaterThan(
      0,
    );
  });

  it("loads more pages using nextCursor", async () => {
    server.use(
      http.get(`${API_BASE}/v1/staff-invites`, ({ request }) => {
        const cursor = new URL(request.url).searchParams.get("cursor");
        if (!cursor) {
          return HttpResponse.json({
            data: [
              {
                id: "inv-1",
                role: "WAITER",
                createdAt: "2026-12-21T10:00:00.000Z",
                expiresAt: "2026-12-28T10:00:00.000Z",
                createdByName: "First Creator",
              },
            ],
            meta: { nextCursor: "cursor-2", hasMore: true },
          });
        }
        return HttpResponse.json({
          data: [
            {
              id: "inv-2",
              role: "CASHIER",
              createdAt: "2026-12-20T10:00:00.000Z",
              expiresAt: "2026-12-27T10:00:00.000Z",
              createdByName: "Second Creator",
            },
          ],
          meta: { nextCursor: null, hasMore: false },
        });
      }),
    );
    renderSection();
    expect(
      (await screen.findAllByText("First Creator")).length,
    ).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    expect(
      (await screen.findAllByText("Second Creator")).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText("First Creator").length).toBeGreaterThan(0);
  });

  it("confirms cancel, calls DELETE, and clears matching share card", async () => {
    let deletedId: string | null = null;
    server.use(
      http.get(`${API_BASE}/v1/staff-invites`, () =>
        HttpResponse.json({
          data: [
            {
              id: "inv-active",
              role: "WAITER",
              createdAt: "2026-12-20T10:00:00.000Z",
              expiresAt: "2026-12-27T10:00:00.000Z",
              createdByName: "Ayse Yilmaz",
            },
          ],
          meta: { nextCursor: null, hasMore: false },
        }),
      ),
      http.delete(`${API_BASE}/v1/staff-invites/:inviteId`, ({ params }) => {
        deletedId = String(params.inviteId);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { onInviteCancelled } = renderSection({
      activeInviteId: "inv-active",
    });
    const cancelButtons = await screen.findAllByRole("button", {
      name: "Cancel invite",
    });
    fireEvent.click(cancelButtons[0]);
    expect(
      screen.getAllByText(
        "The invite code and QR code stop working immediately.",
      ).length,
    ).toBeGreaterThan(0);
    const confirmButtons = screen.getAllByRole("button", {
      name: "Cancel invite",
    });
    fireEvent.click(confirmButtons[0]);
    await waitFor(() => expect(deletedId).toBe("inv-active"));
    expect(onInviteCancelled).toHaveBeenCalledWith("inv-active");
  });

  it("handles 409 already used by showing a notice and clearing the card", async () => {
    server.use(
      http.get(`${API_BASE}/v1/staff-invites`, () =>
        HttpResponse.json({
          data: [
            {
              id: "inv-used",
              role: "CASHIER",
              createdAt: "2026-12-20T10:00:00.000Z",
              expiresAt: "2026-12-27T10:00:00.000Z",
              createdByName: "Ayse Yilmaz",
            },
          ],
          meta: { nextCursor: null, hasMore: false },
        }),
      ),
      http.delete(`${API_BASE}/v1/staff-invites/:inviteId`, () =>
        HttpResponse.json(
          { error: { code: "CONFLICT", message: "already used" } },
          { status: 409 },
        ),
      ),
    );
    const { onInviteCancelled } = renderSection({ activeInviteId: "inv-used" });
    const cancelButtons = await screen.findAllByRole("button", {
      name: "Cancel invite",
    });
    fireEvent.click(cancelButtons[0]);
    fireEvent.click(
      screen.getAllByRole("button", { name: "Cancel invite" })[0],
    );
    expect(
      await screen.findByText(
        "This invite was already used. The list has been refreshed.",
      ),
    ).toBeTruthy();
    expect(onInviteCancelled).toHaveBeenCalledWith("inv-used");
  });

  it("hides cancel actions for a read-only business", async () => {
    server.use(
      http.get(`${API_BASE}/v1/staff-invites`, () =>
        HttpResponse.json({
          data: [
            {
              id: "inv-ro",
              role: "WAITER",
              createdAt: "2026-12-20T10:00:00.000Z",
              expiresAt: "2026-12-27T10:00:00.000Z",
              createdByName: "Ayse Yilmaz",
            },
          ],
          meta: { nextCursor: null, hasMore: false },
        }),
      ),
    );
    renderSection({ readOnly: true });
    expect((await screen.findAllByText("Ayse Yilmaz")).length).toBeGreaterThan(
      0,
    );
    expect(screen.queryByRole("button", { name: "Cancel invite" })).toBeNull();
  });
});
