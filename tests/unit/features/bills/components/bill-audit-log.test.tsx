// @vitest-environment jsdom
/*
 * BillAuditLog timeline tests (Web PLAN 16.3).
 * The hook is mocked so the component is tested in isolation: loading,
 * empty, entries, load-more cursor handling, error and the 403 access
 * denied state, in both locales.
 */
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import enMessages from "../../../../../messages/en.json";
import trMessages from "../../../../../messages/tr.json";
import { BillAuditLog } from "@/features/bills/components/bill-audit-log";
import { ApiError } from "@/lib/api/client";
import type { BillAuditLog as BillAuditLogDto } from "@/lib/api/types";
import type { ListBillAuditLogsResponse } from "@/lib/api/types";

vi.mock("@/features/bills/hooks/use-list-bill-logs", () => ({
  useListBillLogs: vi.fn(),
}));

import { useListBillLogs } from "@/features/bills/hooks/use-list-bill-logs";

const mockedUseListBillLogs = vi.mocked(useListBillLogs);

const now = "2026-01-01T10:00:00.000Z";

type LogPage = {
  data?: ListBillAuditLogsResponse | undefined;
  isLoading?: boolean;
  isFetching?: boolean;
  isError?: boolean;
  error?: unknown;
  isPending?: boolean;
  isLoadingError?: boolean;
  isRefetchError?: boolean;
  isSuccess?: boolean;
  isPlaceholderData?: boolean;
  status?: boolean;
  dataUpdatedAt?: unknown;
  errorUpdatedAt?: unknown;
  failureCount?: number;
  refetch: () => void;
};

function page(overrides: Partial<LogPage> = {}): LogPage {
  const entries = (overrides.data?.data ?? []) as BillAuditLogDto[];
  return {
    data: {
      data: entries,
      meta: overrides.data?.meta ?? { nextCursor: null, hasMore: false },
    },
    isLoading: false,
    isFetching: false,
    isError: false,
    error: undefined,
    refetch: vi.fn(),
    ...overrides,
  };
}

function logEntry(overrides: Record<string, unknown> = {}): BillAuditLogDto {
  return {
    id: "log-1",
    billId: "bill-1",
    action: "BILL_OPENED",
    actorUserId: "user-1",
    actorUserName: "Owner",
    details: null,
    createdAt: now,
    ...overrides,
  } as unknown as BillAuditLogDto;
}

function renderLog(
  locale: "en" | "tr",
  messages: typeof enMessages,
  logPage: LogPage,
) {
  // @ts-expect-error Type mismatch between mock LogPage and UseQueryResult
  mockedUseListBillLogs.mockReturnValue(logPage);
  const ui = (<BillAuditLog businessId="biz-1" billId="bill-1" />) as ReactNode;
  return render(
    <NextIntlClientProvider locale={locale} messages={messages}>
      {ui}
    </NextIntlClientProvider>,
  );
}

afterEach(cleanup);

describe("BillAuditLog", () => {
  it("shows the loader while the first page loads", () => {
    renderLog("en", enMessages, page({ data: undefined, isLoading: true }));

    // role="status" has no accessible name from its text, so match the text.
    expect(screen.getByText(enMessages.BillsPage.auditLogLoading)).toBeTruthy();
  });

  it("renders each audit log entry with action, actor and time", () => {
    renderLog(
      "en",
      enMessages,
      page({
        data: {
          data: [
            logEntry({
              id: "log-1",
              action: "ITEM_ADDED",
              actorUserName: "Ada Lovelace",
              createdAt: now,
            }),
            logEntry({
              id: "log-2",
              action: "BILL_CLOSED",
              actorUserName: null,
              createdAt: now,
            }),
          ],
          meta: { nextCursor: null, hasMore: false },
        },
      }),
    );

    expect(screen.getByText("Audit log")).toBeTruthy();
    expect(screen.getByText("Item added")).toBeTruthy();
    expect(screen.getByText("Ada Lovelace")).toBeTruthy();
    expect(screen.getByText("Bill closed")).toBeTruthy();
    expect(
      screen.getByText(enMessages.BillsPage.auditLogUnknownActor),
    ).toBeTruthy();
    expect(document.querySelector(`time[dateTime="${now}"]`)).toBeTruthy();
  });

  it("shows the empty state without entries", () => {
    renderLog(
      "en",
      enMessages,
      page({ data: { data: [], meta: { nextCursor: null, hasMore: false } } }),
    );

    expect(screen.getByText(enMessages.BillsPage.auditLogEmpty)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Load more/i })).toBeNull();
  });

  it("shows a generic error banner with a retry button", () => {
    const error = new Error("boom") as Error & { status: number; code: string };
    error.status = 500;
    error.code = "INTERNAL_ERROR";
    renderLog("en", enMessages, page({ isError: true, error }));

    expect(screen.getByText(enMessages.BillsPage.auditLogError)).toBeTruthy();
    expect(
      screen.getByRole("button", { name: enMessages.BillsPage.auditLogRetry }),
    ).toBeTruthy();
  });

  it("shows access denied without a retry button on 403", () => {
    // The component only treats real ApiError instances as 403, as the client
    // produces them.
    const forbidden = new ApiError({
      status: 403,
      code: "FORBIDDEN",
      message: "forbidden",
    });
    renderLog("en", enMessages, page({ isError: true, error: forbidden }));

    expect(
      screen.getByText(enMessages.BillsPage.auditLogAccessDenied),
    ).toBeTruthy();
    expect(
      screen.queryByRole("button", {
        name: enMessages.BillsPage.auditLogRetry,
      }),
    ).toBeNull();
  });

  it("renders in Turkish", () => {
    renderLog(
      "tr",
      trMessages,
      page({
        data: {
          data: [
            logEntry({
              id: "log-1",
              action: "ITEM_ADDED",
              actorUserName: "Ada Lovelace",
              createdAt: now,
            }),
          ],
          meta: { nextCursor: null, hasMore: false },
        },
      }),
    );

    expect(screen.getByText("Denetim günlüğü")).toBeTruthy();
    expect(screen.getByText("Ürün eklendi")).toBeTruthy();
    expect(screen.getByText("Ada Lovelace")).toBeTruthy();
  });

  it("names the tables and shows an unknown action as it is", () => {
    renderLog(
      "en",
      enMessages,
      page({
        data: {
          data: [
            logEntry({
              id: "log-1",
              action: "BILL_MOVED",
              details: { fromTableName: "Masa 3", toTableName: "Masa 7" },
            }),
            logEntry({
              id: "log-2",
              action: "TABLES_LINKED",
              details: {
                tables: [
                  { tableId: "t1", tableName: "Masa 1" },
                  { tableId: "t2", tableName: "Masa 20" },
                ],
              },
            }),
            logEntry({ id: "log-3", action: "BILL_SPLIT_LATER" }),
          ],
          meta: { nextCursor: null, hasMore: false },
        },
      }),
    );

    expect(screen.getByText("Masa 3 → Masa 7")).toBeTruthy();
    expect(screen.getByText("Tables merged")).toBeTruthy();
    expect(screen.getByText("Masa 1 + Masa 20")).toBeTruthy();
    expect(screen.getByText("BILL_SPLIT_LATER")).toBeTruthy();
  });

  it("sends the next cursor when Load more is clicked", async () => {
    const first = page({
      data: {
        data: [
          logEntry({
            id: "log-1",
            action: "BILL_OPENED",
            actorUserName: "Owner",
            createdAt: now,
          }),
        ],
        meta: { nextCursor: "page-2", hasMore: true },
      },
    });
    const second = page({
      data: { data: [], meta: { nextCursor: null, hasMore: false } },
    });
    // Pick the page by the cursor the hook receives, not by call order: the
    // component re-renders several times before Load more is clicked. The
    // LogPage mock is a structural subset of the query result, so it is cast
    // at this boundary.
    const pageFor = (options: { cursor?: string | null } | undefined) =>
      (options?.cursor === "page-2" ? second : first) as unknown as ReturnType<
        typeof useListBillLogs
      >;
    mockedUseListBillLogs.mockImplementation((options) => pageFor(options));

    const ui = (
      <BillAuditLog businessId="biz-1" billId="bill-1" />
    ) as ReactNode;
    render(
      <NextIntlClientProvider locale="en" messages={enMessages}>
        {ui}
      </NextIntlClientProvider>,
    );

    await waitFor(() => expect(screen.getByText("Bill opened")).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    await waitFor(() =>
      expect(mockedUseListBillLogs.mock.calls.at(-1)?.[0]?.cursor).toBe(
        "page-2",
      ),
    );
  });

  it("disables Load more while fetching the next page", () => {
    renderLog(
      "en",
      enMessages,
      page({
        data: {
          data: [
            logEntry({
              id: "log-1",
              action: "BILL_OPENED",
              actorUserName: "Owner",
              createdAt: now,
            }),
          ],
          meta: { nextCursor: "page-2", hasMore: true },
        },
        isFetching: true,
      }),
    );

    const button = screen.getByRole("button", { name: /Loading more…/ });
    expect((button as HTMLButtonElement).disabled).toBe(true);
  });
});
