// @vitest-environment jsdom
/*
 * Table activity screen with the real hook against MSW: names, filters as
 * instants of the business day, the next page, unknown actions, 403.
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
import type { ReactNode } from "react";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import enMessages from "../../../../messages/en.json";
import trMessages from "../../../../messages/tr.json";
import { TableActivityPageContent } from "@/features/reports/components/table-activity-page-content";
import { createQueryClient } from "@/lib/query/create-query-client";
import { session } from "@/lib/session/session";
import { server } from "../../api/server";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ children }: { children: ReactNode }) => <a>{children}</a>,
}));
vi.mock("@/lib/session/use-session-state", () => ({
  useSessionState: () => ({ status: "signed-in" }),
}));
vi.mock("@/features/auth/hooks/use-me", () => ({
  useMe: () => ({ data: { businessId: "business-1", userRole: "OWNER" } }),
}));

const URL_ACTIVITY = "http://localhost:3000/v1/table-activity";
let requests: URLSearchParams[] = [];

const entry = (id: string, action: string, more: object) => ({
  id,
  action,
  actorUserId: "u1",
  actorUserName: "Ada Lovelace",
  billId: null,
  groupId: null,
  tableIds: ["table-1", "table-2"],
  details: null,
  createdAt: "2026-12-24T09:30:00.000Z",
  ...more,
});

beforeAll(() => {
  vi.stubEnv("NEXT_PUBLIC_API_URL", "http://localhost:3000");
  server.listen();
});
beforeEach(() => {
  requests = [];
  session.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
  server.use(
    http.get(URL_ACTIVITY, ({ request }) => {
      const query = new URL(request.url).searchParams;
      requests.push(query);
      return HttpResponse.json(
        query.get("cursor")
          ? {
              data: [
                entry("a3", "TABLES_SPLIT_LATER", { actorUserName: null }),
              ],
              meta: { nextCursor: null, hasMore: false },
            }
          : {
              data: [
                entry("a1", "TABLES_UNLINKED", {
                  details: { keepTableId: "table-1" },
                }),
                entry("a2", "BILL_TRANSFERRED", {
                  details: {
                    fromTableName: "Old name",
                    toTableName: "Table 2",
                  },
                }),
              ],
              meta: { nextCursor: "page-2", hasMore: true },
            },
      );
    }),
  );
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => {
  session.clearSession({ broadcast: false });
  server.close();
});

const open = (locale: "en" | "tr" = "en") =>
  render(
    <QueryClientProvider client={createQueryClient()}>
      <NextIntlClientProvider
        locale={locale}
        messages={locale === "tr" ? trMessages : enMessages}
      >
        <TableActivityPageContent />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );

describe("TableActivityPageContent", () => {
  it("lists who did what with which tables, and loads more", async () => {
    open();
    expect(await screen.findByText("Old name → Table 2")).toBeTruthy();
    expect(screen.getByText("Tables separated")).toBeTruthy();
    // Unlink entries only carry ids; the names come from the table list.
    expect(await screen.findByText("Table 1, Table 2")).toBeTruthy();
    expect(screen.getAllByText("Ada Lovelace")).toHaveLength(2);

    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    expect(await screen.findByText("TABLES_SPLIT_LATER")).toBeTruthy();
    expect(screen.getByText("Unknown person")).toBeTruthy();
    expect(requests.at(-1)!.get("cursor")).toBe("page-2");
    expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
  });

  it("names the area in the filter, but never adds one to an entry", async () => {
    server.use(
      http.get("http://localhost:3000/v1/tables", () =>
        HttpResponse.json({
          data: [
            { id: "table-1", name: "Table 1", areaId: "a1" },
            { id: "table-2", name: "Table 1", areaId: "a2" },
          ],
          meta: { nextCursor: null, hasMore: false },
        }),
      ),
      http.get("http://localhost:3000/v1/table-areas", () =>
        HttpResponse.json({
          data: [
            { id: "a1", name: "Terrace" },
            { id: "a2", name: "Garden" },
          ],
          meta: { nextCursor: null, hasMore: false },
        }),
      ),
    );
    open();
    expect(
      await screen.findByRole("option", { name: "Terrace · Table 1" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("option", { name: "Garden · Table 1" }),
    ).toBeTruthy();
    // Stored before areas existed.
    expect(await screen.findByText("Old name → Table 2")).toBeTruthy();
    expect(screen.getByText("Table 1, Table 1")).toBeTruthy();
  });

  it("filters by business day and table", async () => {
    open();
    await screen.findByText("Old name → Table 2");
    fireEvent.change(screen.getByLabelText("From"), {
      target: { value: "2026-12-23" },
    });
    fireEvent.change(screen.getByLabelText("To"), {
      target: { value: "2026-12-24" },
    });
    fireEvent.change(screen.getByLabelText("Table"), {
      target: { value: "table-2" },
    });
    await waitFor(() =>
      expect(Object.fromEntries(requests.at(-1)!)).toEqual({
        from: "2026-12-22T21:00:00.000Z",
        to: "2026-12-24T20:59:59.999Z",
        tableId: "table-2",
        limit: "50",
      }),
    );
    fireEvent.change(screen.getByLabelText("To"), {
      target: { value: "2026-12-01" },
    });
    expect(
      screen.getByText("The end date is before the start date."),
    ).toBeTruthy();
  });

  it("explains a missing permission in Turkish", async () => {
    server.use(
      http.get(URL_ACTIVITY, () =>
        HttpResponse.json(
          { error: { code: "FORBIDDEN", message: "raw" } },
          { status: 403 },
        ),
      ),
    );
    open("tr");
    expect(
      await screen.findByText("Masa hareketlerini görme izniniz yok."),
    ).toBeTruthy();
    expect(screen.queryByText("raw")).toBeNull();
  });
});
