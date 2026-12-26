// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { HttpResponse, http } from "msw";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import messages from "../../../../messages/tr.json";
import { UnlinkTablesForm } from "@/features/tables/components/unlink-tables-form";
import { server } from "../../api/server";
import type { Bill, TableGroupRef } from "@/lib/api/types";

const BASE = "http://localhost:3000";
const BUSINESS_ID = "00000000-0000-7000-8000-000000000001";
const GROUP_ID = "00000000-0000-7000-8000-000000000010";
const TABLE_A = "00000000-0000-7000-8000-0000000000a1";
const TABLE_B = "00000000-0000-7000-8000-0000000000b1";

const group: TableGroupRef = {
  id: GROUP_ID,
  version: 2,
  tableIds: [TABLE_A, TABLE_B],
};

const bill = {
  id: "00000000-0000-7000-8000-0000000000c1",
  tableId: TABLE_A,
  tableIds: [TABLE_A, TABLE_B],
  billType: "DINE_IN",
  status: "OPEN",
  currency: "TRY",
  version: 3,
  subtotalKurus: 10000,
  discountTotalKurus: 0,
  vatTotalKurus: 909,
  totalKurus: 10000,
  paidTotalKurus: 0,
  remainingTotalKurus: 10000,
  items: [],
  discounts: [],
  payments: [],
  openedAt: "2026-12-25T10:00:00.000Z",
  createdAt: "2026-12-25T10:00:00.000Z",
  updatedAt: "2026-12-25T10:00:00.000Z",
} as unknown as Bill;

beforeAll(() => server.listen());
afterAll(() => server.close());

describe("UnlinkTablesForm", () => {
  it("does not refetch preview or flash an error after unlinking succeeds", async () => {
    let previewCalls = 0;
    let unlinked = false;
    const onDone = vi.fn();

    server.use(
      http.get(`${BASE}/v1/table-groups/${GROUP_ID}/unlink-preview`, () => {
        previewCalls += 1;
        if (unlinked) {
          return HttpResponse.json(
            { code: "NOT_FOUND", message: "Group not found" },
            { status: 404 },
          );
        }
        return HttpResponse.json({
          groupId: GROUP_ID,
          groupVersion: 2,
          keepTableId: TABLE_A,
          allowed: true,
          refusedTableIds: [],
          tables: [
            {
              tableId: TABLE_A,
              outcome: "KEEP_BILL",
              totalKurus: 10000,
              paidTotalKurus: 0,
              remainingTotalKurus: 10000,
            },
            {
              tableId: TABLE_B,
              outcome: "FREE",
              totalKurus: 0,
              paidTotalKurus: 0,
              remainingTotalKurus: 0,
            },
          ],
        });
      }),
      http.post(`${BASE}/v1/table-groups/${GROUP_ID}/unlink`, () => {
        unlinked = true;
        return HttpResponse.json({
          groupId: GROUP_ID,
          bills: [{ ...bill, version: 4, tableIds: [TABLE_A] }],
        });
      }),
    );

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <NextIntlClientProvider locale="tr" messages={messages}>
          <UnlinkTablesForm
            tableId={TABLE_A}
            group={group}
            bill={bill}
            tableNames={
              new Map([
                [TABLE_A, "Masa 1"],
                [TABLE_B, "Masa 2"],
              ])
            }
            businessId={BUSINESS_ID}
            onDone={onDone}
          />
        </NextIntlClientProvider>
      </QueryClientProvider>,
    );

    const button = await screen.findByRole("button", {
      name: messages.TablesPage.separateTables,
    });
    await waitFor(() =>
      expect((button as HTMLButtonElement).disabled).toBe(false),
    );
    expect(previewCalls).toBe(1);

    fireEvent.click(button);

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(previewCalls).toBe(1);
    expect(screen.queryByText(messages.TablesPage.separateError)).toBeNull();
  });
});
