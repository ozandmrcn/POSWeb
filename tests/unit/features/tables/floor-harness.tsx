/*
 * Floor screen with its real hooks against MSW, for tests about what the
 * backend answers (pages, areas, permissions). A test file mocks
 * `@/i18n/navigation` and `next/navigation` itself, because `vi.mock` only
 * works in the file that needs it.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import enMessages from "../../../../messages/en.json";
import trMessages from "../../../../messages/tr.json";
import type { Bill, MeResponse, Table } from "@/lib/api/types";
import { createQueryClient } from "@/lib/query/create-query-client";
import { server } from "../../api/server";

export const API = "http://localhost:3000";
export const V1 = `${API}/v1`;

export const tableRow = (id: string, more: Partial<Table> = {}) =>
  ({
    id,
    name: `Table ${id}`,
    isActive: true,
    seats: 4,
    group: null,
    ...more,
  }) as unknown as Table;

export const billRow = (id: string, tableIds: string[]) =>
  ({
    id,
    tableId: tableIds[0] ?? null,
    tableIds,
    billType: tableIds.length > 0 ? "DINE_IN" : "COUNTER",
    status: "OPEN",
    currency: "TRY",
    version: 1,
    totalKurus: 3000,
    paidTotalKurus: 0,
    remainingTotalKurus: 3000,
    items: [{ id: `${id}-item` }],
    payments: [],
    openedAt: "2026-01-01T10:00:00.000Z",
  }) as unknown as Bill;

/** Answers `rows` in cursor pages of `size`, like every list endpoint. */
export const pagedList = <T extends object>(
  path: string,
  rows: () => T[],
  size = 200,
) =>
  http.get(`${V1}${path}`, ({ request }) => {
    const start = Number(new URL(request.url).searchParams.get("cursor") ?? 0);
    const hasMore = rows().length > start + size;
    return HttpResponse.json({
      data: rows().slice(start, start + size),
      meta: { nextCursor: hasMore ? String(start + size) : null, hasMore },
    });
  });

export const serveMe = (more: Partial<MeResponse> = {}) =>
  server.use(
    http.get(`${V1}/auth/me`, () =>
      HttpResponse.json({
        userId: "user-1",
        userName: "Test User",
        userEmail: "user@example.test",
        userRole: "OWNER",
        businessId: "business-1",
        businessStatus: "ACTIVE",
        permissions: [],
        ...more,
      }),
    ),
  );

export function renderWithProviders(
  children: ReactNode,
  locale: "en" | "tr" = "en",
) {
  const queryClient = createQueryClient();
  const view = render(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === "en" ? enMessages : trMessages}
    >
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </NextIntlClientProvider>,
  );
  return { ...view, queryClient };
}
