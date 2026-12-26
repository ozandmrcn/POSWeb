// @vitest-environment jsdom
/*
 * Order screen behaviour with mocked data hooks: nothing is sent before Save,
 * roles and device settings decide which controls exist, and unsaved work is
 * not lost silently. jsdom has no layout, so the tablet pane and the phone bar
 * are both in the document; queries are scoped to the pane.
 */
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import enMessages from "../../../../messages/en.json";
import trMessages from "../../../../messages/tr.json";
import { OrderEntryPageContent } from "@/features/tables/components/order-entry-page-content";
import {
  DEFAULT_LOCAL_LAUNCHER_SETTINGS,
  saveLocalLauncherSettings,
} from "@/features/settings/local-settings";
import { ApiError } from "@/lib/api/client";
import { staffMember } from "../permissions/role-permissions";

const push = vi.fn();
const save = vi.fn();
const lookup = vi.fn();
const createReceipt = vi.fn();
let role: "OWNER" | "CASHIER" | "WAITER";
let businessStatus: string;
let bill: Record<string, unknown> | null;

const replace = vi.fn();
let saleBill: Record<string, unknown> | undefined;

let search = "";
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(search),
}));
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push, replace }),
}));
vi.mock("@/lib/session/use-session-state", () => ({
  useSessionState: () => ({ status: "signed-in" }),
}));
vi.mock("@/features/auth/hooks/use-me", () => ({
  useMe: () => ({
    data: { businessId: "business-1", ...staffMember(role), businessStatus },
  }),
}));
vi.mock("@/features/tables/hooks/use-get-table", () => ({
  useGetTable: (id?: string) => ({
    data: id ? { id: "t1", name: "Garden 4", isActive: true } : undefined,
  }),
}));
vi.mock("@/features/tables/hooks/use-list-tables", () => ({
  useListTables: () => ({}),
}));
vi.mock("@/features/bills/hooks/use-get-bill", () => ({
  useGetBill: (id: string | null) => ({
    data: id ? saleBill : undefined,
    dataUpdatedAt: Date.now(),
  }),
}));
vi.mock("@/features/bills/hooks/use-list-bills", () => ({
  useListBills: () => ({
    data: { data: bill ? [bill] : [] },
    dataUpdatedAt: Date.now(),
  }),
}));
const PRODUCTS = [
  ["latte", "Latte", 9500, "hot", "111"],
  ["tea", "Tea", 3000, "hot", "222"],
  ["cake", "Cake", 15000, "sweet", "333"],
].map(([id, name, unitPriceKurus, categoryId, code]) => ({
  id,
  name,
  unitPriceKurus,
  categoryId,
  currency: "TRY",
  isActive: true,
  imageUrl: null,
  barcodes: [code],
}));
vi.mock("@/features/menu/hooks/use-list-all-products", () => ({
  useListAllProducts: () => ({ data: PRODUCTS }),
}));
vi.mock("@/features/menu/hooks/use-list-categories", () => ({
  useListCategories: () => ({
    data: {
      data: [
        { id: "hot", name: "Hot drinks" },
        { id: "sweet", name: "Desserts" },
      ],
    },
  }),
}));
vi.mock("@/features/menu/hooks/use-get-product-by-barcode", () => ({
  useLookupProductByBarcode: () => ({ mutateAsync: lookup }),
}));
vi.mock("@/features/tables/hooks/use-save-table-order", () => ({
  useSaveTableOrder: () => ({ mutateAsync: save, isPending: false }),
}));
vi.mock("@/features/receipts/hooks/use-create-receipt", () => ({
  useCreateReceipt: () => ({ mutateAsync: createReceipt, isPending: false }),
}));
vi.mock("@/features/orders/hooks/use-order-settings", () => ({
  useOrderSettings: () => ({ data: undefined }),
}));
vi.mock("@/features/requests/hooks/use-create-table-request", () => ({
  useCreateTableRequest: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("@/features/tables/components/waiting-order-items", () => ({
  WaitingOrderItems: () => null,
}));
vi.mock("@/features/printing/components/bill-print-status-strip", () => ({
  BillPrintStatusStrip: () => null,
}));

const SAVED_BILL = {
  id: "bill-1",
  tableId: "t1",
  status: "OPEN",
  currency: "TRY",
  version: 3,
  totalKurus: 19000,
  discounts: [],
  openDurationSeconds: 65,
  openedByUserName: "Ada Lovelace",
  items: [
    {
      id: "i1",
      productId: "latte",
      productName: "Latte",
      unitPriceKurus: 9500,
      quantity: 2,
      note: null,
      lineTotalKurus: 19000,
    },
  ],
};

beforeEach(() => {
  role = "WAITER";
  businessStatus = "ACTIVE";
  search = "";
  bill = null;
  saleBill = undefined;
  save.mockResolvedValue(null);
  saveLocalLauncherSettings(DEFAULT_LOCAL_LAUNCHER_SETTINGS);
  vi.stubGlobal("print", vi.fn());
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function open(locale: "en" | "tr" = "en", tableId = "t1") {
  render(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === "tr" ? trMessages : enMessages}
    >
      <OrderEntryPageContent tableId={tableId} />
    </NextIntlClientProvider>,
  );
  // Device settings are applied in the frame after the first render.
  await act(
    () => new Promise<void>((done) => requestAnimationFrame(() => done())),
  );
}
const pane = () => within(screen.getByRole("complementary"));
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const paneButton = (name: string) =>
  pane().getByRole<HTMLButtonElement>("button", { name });
const searchField = () => screen.getByLabelText("Search products");
const enter = (value: string) => {
  fireEvent.change(searchField(), { target: { value } });
  fireEvent.submit(screen.getByRole("search"));
};

describe("new order", () => {
  it("sends nothing until a waiter saves", async () => {
    await open();
    expect(paneButton("Save").disabled).toBe(true);
    fireEvent.click(button(/^Add Latte/));
    fireEvent.click(button(/^Add Latte/));
    expect(save).not.toHaveBeenCalled();
    expect(pane().getByText("+2 new")).toBeTruthy();
    expect(pane().getByText("Estimated total")).toBeTruthy();

    fireEvent.click(paneButton("Save"));
    await screen.findByText("Order saved.");
    expect(save.mock.calls[0]![0]).toMatchObject({
      tableId: "t1",
      bill: null,
      draft: { additions: { "latte|9500|": { quantity: 2 } } },
    });
  });

  it("explains a save conflict", async () => {
    save.mockRejectedValue(
      new ApiError({ status: 409, code: "VERSION_CONFLICT", message: "x" }),
    );
    await open();
    fireEvent.click(button(/^Add Tea/));
    fireEvent.click(paneButton("Save"));
    expect(await screen.findByText(/changed on another device/)).toBeTruthy();
  });

  it("goes straight back when nothing changed, and asks when something did", async () => {
    await open();
    fireEvent.click(button("Back to tables"));
    expect(push).toHaveBeenCalledWith("/tables");
    push.mockClear();

    fireEvent.click(button(/^Add Tea/));
    fireEvent.click(button("Back to tables"));
    expect(push).not.toHaveBeenCalled();
    fireEvent.click(
      await screen.findByRole("button", { name: "Leave without saving" }),
    );
    expect(push).toHaveBeenCalledWith("/tables");
  });
});

describe("sale without a table", () => {
  const SALE = { ...SAVED_BILL, tableId: null, billType: "TAKEAWAY" };

  it("opens a takeaway only on save, then shows it under its own address", async () => {
    save.mockResolvedValue({ ...SALE, id: "bill-9" });
    await open("en", "new-takeaway");
    expect(screen.getByRole("heading", { name: "Takeaway" })).toBeTruthy();
    expect(save).not.toHaveBeenCalled();
    fireEvent.click(button(/^Add Tea/));
    fireEvent.click(paneButton("Save"));
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith("/tables/sale-bill-9/order"),
    );
    expect(save.mock.calls.at(-1)![0]).toMatchObject({
      tableId: null,
      saleType: "TAKEAWAY",
      bill: null,
    });
  });

  it("continues the opened bill when saving its products failed", async () => {
    saleBill = SALE;
    save.mockImplementationOnce(async (input) => {
      input.onOpened(SALE);
      throw new Error("offline");
    });
    await open("en", "new-counter");
    fireEvent.click(button(/^Add Tea/));
    fireEvent.click(paneButton("Save"));
    await screen.findByText(/could not be fully saved/);
    fireEvent.click(paneButton("Save"));
    await waitFor(() =>
      expect(save.mock.calls.at(-1)![0]).toMatchObject({ bill: SALE }),
    );
  });

  it("does not take orders on a closed sale", async () => {
    saleBill = { ...SALE, status: "CLOSED" };
    await open("en", "sale-bill-1");
    expect(screen.getByText(/This sale is closed/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
  });
});

describe("saved order", () => {
  beforeEach(() => {
    bill = SAVED_BILL;
  });

  it("shows the server total and drafts decrease and delete", async () => {
    await open();
    expect(pane().getByText("Total")).toBeTruthy();
    expect(screen.getByText("Ada Lovelace")).toBeTruthy();
    expect(screen.getByRole("timer").textContent).toBe("00:01:05");

    fireEvent.click(paneButton("One less Latte"));
    expect(pane().getByText("−1 on save")).toBeTruthy();
    fireEvent.click(paneButton("Remove Latte"));
    expect(pane().getByText("−2 on save")).toBeTruthy();
    expect(paneButton("One less Latte").disabled).toBe(true);
    expect(save).not.toHaveBeenCalled();
  });

  it("is view-only while the business is read-only", async () => {
    businessStatus = "EXPIRED";
    await open();
    expect(screen.getByText(/look at this order/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
    expect((button(/^Add Latte/) as HTMLButtonElement).disabled).toBe(true);
  });

  it("goes back to the area tab it was opened from", async () => {
    search = "?area=a1";
    await open();
    fireEvent.click(button("Back to tables"));
    expect(push).toHaveBeenCalledWith("/tables?area=a1");
  });

  it("offers printing to managers and the actions menu to every role", async () => {
    await open();
    expect(screen.queryByRole("button", { name: "Print receipt" })).toBeNull();
    // A waiter may merge tables and send the order to the kitchen.
    expect(button("Table actions")).toBeTruthy();
    cleanup();
    role = "CASHIER";
    await open();
    expect(button("Print receipt")).toBeTruthy();
    expect(button("Table actions")).toBeTruthy();
  });

  it("prints the stored receipt snapshot on request", async () => {
    role = "OWNER";
    createReceipt.mockResolvedValue({
      id: "r1",
      receiptNo: 7,
      kind: "BILL_SUMMARY",
      snapshot: {
        currency: "TRY",
        printedAt: "2026-01-01T10:00:00.000Z",
        lines: SAVED_BILL.items,
        payments: [],
        subtotalKurus: 19000,
        discountTotalKurus: 0,
        paidTotalKurus: 0,
        changeDueKurus: 0,
        totalKurus: 19000,
      },
    });
    await open();
    expect(window.print).not.toHaveBeenCalled();
    fireEvent.click(button("Print receipt"));
    await waitFor(() => expect(window.print).toHaveBeenCalledTimes(1));
    expect(
      document.querySelector("body > .receipt-print-text")?.textContent,
    ).toContain("Latte");
  });

  it("hides printing when receipts are switched off on this device", async () => {
    role = "OWNER";
    saveLocalLauncherSettings({
      ...DEFAULT_LOCAL_LAUNCHER_SETTINGS,
      receiptActions: false,
    });
    await open();
    expect(screen.queryByRole("button", { name: "Print receipt" })).toBeNull();
  });
});

describe("finding products", () => {
  it("filters by category and searches the whole menu", async () => {
    await open();
    fireEvent.click(screen.getAllByRole("button", { name: "Desserts" })[0]!);
    expect(screen.queryByRole("button", { name: /^Add Latte/ })).toBeNull();
    fireEvent.change(searchField(), { target: { value: "lat" } });
    expect(button(/^Add Latte/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Add Cake/ })).toBeNull();
  });

  it("adds a scanned product and clears the field", async () => {
    await open();
    enter("333");
    expect(await screen.findByText("Cake added.")).toBeTruthy();
    await waitFor(() =>
      expect((searchField() as HTMLInputElement).value).toBe(""),
    );
    expect(lookup).not.toHaveBeenCalled();
  });

  it("asks the backend for a code the catalog does not know", async () => {
    lookup.mockRejectedValue(
      new ApiError({ status: 404, code: "NOT_FOUND", message: "x" }),
    );
    await open();
    enter("999");
    expect(
      await screen.findByText(/No product matches this barcode/),
    ).toBeTruthy();
    expect(lookup).toHaveBeenCalledWith("999");
  });

  it("removes barcode entry when it is switched off on this device", async () => {
    saveLocalLauncherSettings({
      ...DEFAULT_LOCAL_LAUNCHER_SETTINGS,
      barcodeEnabled: false,
    });
    await open();
    expect(screen.queryByRole("button", { name: /Scan barcode/ })).toBeNull();
    enter("333");
    expect(screen.queryByText("Cake added.")).toBeNull();
    expect(lookup).not.toHaveBeenCalled();
  });

  it("renders in Turkish", async () => {
    await open("tr");
    expect(paneButton("Kaydet")).toBeTruthy();
    expect(button(/^Latte ekle/)).toBeTruthy();
  });
});
