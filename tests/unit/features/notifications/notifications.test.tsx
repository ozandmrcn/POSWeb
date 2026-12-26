// @vitest-environment jsdom
/* Stored notifications: hooks, incoming records and their wording. */
import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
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
import { describeNotification } from "@/features/notifications/describe";
import { useDismissNotification } from "@/features/notifications/hooks/use-dismiss-notification";
import { useNotifications } from "@/features/notifications/hooks/use-notifications";
import { useReadNotifications } from "@/features/notifications/hooks/use-read-notifications";
import { createIncomingNotificationHandler } from "@/features/notifications/incoming";
import type { UserNotification } from "@/features/notifications/types";
import { createApiClient } from "@/lib/api/client";
import { createQueryClient } from "@/lib/query/create-query-client";
import { SessionManager } from "@/lib/session/session";
import { server } from "../../api/server";

const API = "http://localhost:3000";

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const manager = new SessionManager({
  locks: null,
  channelFactory: null,
  refreshFn: async () => null,
  logoutFn: async () => undefined,
});
manager.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
const client = createApiClient({
  baseUrl: API,
  getAccessToken: () => manager.getAccessToken(),
});

const record = (over: Partial<UserNotification> = {}): UserNotification => ({
  id: "n1",
  type: "ORDER_PHASE",
  billId: "b1",
  tableId: "t1",
  requestId: null,
  requestStatus: null,
  phase: "READY",
  actorUserId: "u2",
  actorUserName: "Ada",
  title: null,
  body: null,
  createdAt: "2026-12-26T10:00:00.000Z",
  readAt: null,
  ...over,
});

describe("notification hooks", () => {
  it("lists, marks read and dismisses", async () => {
    server.use(
      http.get(`${API}/v1/notifications`, () =>
        HttpResponse.json({
          data: [record()],
          meta: { nextCursor: null, hasMore: false },
          unreadCount: 1,
        }),
      ),
      http.post(`${API}/v1/notifications/read`, () =>
        HttpResponse.json({ unreadCount: 0 }),
      ),
      http.post(`${API}/v1/notifications/n1/dismiss`, () =>
        HttpResponse.json({ unreadCount: 0 }),
      ),
    );
    const queryClient = createQueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const options = { businessId: "b", manager, client };
    const { result } = renderHook(
      () => ({
        list: useNotifications(options),
        read: useReadNotifications(options),
        dismiss: useDismissNotification(options),
      }),
      { wrapper },
    );
    await waitFor(() => expect(result.current.list.data?.unreadCount).toBe(1));
    await act(async () => {
      await result.current.read.mutateAsync({ ids: ["n1"] });
    });
    await waitFor(() => expect(result.current.list.data?.unreadCount).toBe(0));
    expect(result.current.list.data?.data[0]?.readAt).not.toBeNull();
    await act(async () => {
      await result.current.dismiss.mutateAsync("n1");
    });
    await waitFor(() => expect(result.current.list.data?.data).toEqual([]));
  });

  it("sounds once per record and never for one's own action", () => {
    const play = vi.fn();
    const handle = createIncomingNotificationHandler({
      businessId: "b",
      userId: "me",
      queryClient: createQueryClient(),
      play,
    });
    handle(record());
    handle(record());
    handle(record({ id: "n2", actorUserId: "me" }));
    expect(play).toHaveBeenCalledTimes(1);
  });
});

describe("describeNotification", () => {
  const t = (key: string, values?: Record<string, string>) =>
    values ? `${key}:${values.name}` : key;

  it("names the phase, the table and who did it", () => {
    expect(describeNotification(record(), t, "3")).toMatchObject({
      title: "phase.READY",
      body: "numberedTable:3 · Ada",
    });
  });

  it("keeps the words of a staff message", () => {
    const message = record({ type: "MESSAGE", title: "Hi", body: "Team" });
    expect(describeNotification(message, t, null)).toEqual({
      title: "Hi",
      body: "Team · Ada",
    });
  });

  it("points a waiter call at the calls", () => {
    const call = record({ type: "TABLE_REQUEST", callReason: "BILL" });
    expect(describeNotification(call, t, "Terrace 1")).toMatchObject({
      title: "call.BILL",
      body: "Terrace 1",
      href: "/requests?view=calls",
    });
  });
});
