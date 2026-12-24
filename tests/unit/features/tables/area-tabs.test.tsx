// @vitest-environment jsdom
/*
 * Area tabs on the floor (Web PLAN 18.3), with the real hooks: what the backend
 * lists decides the tabs, and the address remembers the open one.
 */
import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { http, HttpResponse } from "msw";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  expect,
  it,
  vi,
} from "vitest";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { TablesPageContent } from "@/features/tables/components/tables-page-content";
import { tableKeys } from "@/features/tables/keys";
import type { Table } from "@/lib/api/types";
import { session } from "@/lib/session/session";
import { server } from "../../api/server";
import {
  API,
  V1,
  billRow,
  pagedList,
  renderWithProviders,
  serveMe,
  tableRow,
} from "./floor-harness";

const push = vi.fn();
vi.mock("next/navigation", async () => ({
  useSearchParams: (await import("./address-params")).useAddressParams,
}));
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  usePathname: () => "/tables",
}));
vi.stubEnv("NEXT_PUBLIC_API_URL", API);

const TERRACE = { id: "area-t", name: "Terrace" };
const GARDEN = { id: "area-g", name: "Garden" };
let tables: Table[];
let areas: { id: string; name: string }[];
let queryClient: QueryClient;

function KeepClient() {
  queryClient = useQueryClient();
  return null;
}

beforeAll(() => server.listen());
beforeEach(() => {
  window.history.replaceState(null, "", "/en/tables");
  session.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
  serveMe();
  tables = [
    tableRow("1", { areaId: "area-t" }),
    tableRow("2", { areaId: "area-g" }),
    tableRow("3", { areaId: null }),
  ];
  areas = [TERRACE, GARDEN];
  server.use(
    pagedList("/tables", () => tables),
    pagedList("/bills", () => [billRow("b1", ["1"])]),
    pagedList("/table-areas", () => areas),
  );
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => {
  server.close();
  vi.unstubAllEnvs();
});

const open = async (locale: "en" | "tr" = "en") => {
  const view = renderWithProviders(
    <>
      <KeepClient />
      <TablesPageContent />
    </>,
    locale,
  );
  await screen.findByRole("heading", { level: 1 });
  return view;
};
const tabNames = () =>
  screen.queryAllByRole("tab").map((tab) => tab.getAttribute("aria-label"));
const selected = () =>
  screen.getByRole("tab", { selected: true }).getAttribute("aria-label");
const cards = () =>
  [...document.querySelectorAll("article")].map(
    (card) => card.querySelector("h3")!.textContent,
  );
const areaLines = () =>
  [...document.querySelectorAll("article")].map(
    (card) => card.querySelector("[data-table-area]")?.textContent ?? null,
  );

it("shows only All, without area names, in a cafe without areas", async () => {
  areas = [];
  tables = [tableRow("1", { areaId: null })];
  await open();
  expect(tabNames()).toEqual(["All, 1 table"]);
  expect(areaLines()).toEqual([null]);
});

it("lists All first and names the area of every card there", async () => {
  await open();
  expect(tabNames()).toEqual([
    "All, 3 tables",
    "Terrace, 1 table",
    "Garden, 1 table",
  ]);
  expect(cards()).toEqual(["Table 1", "Table 2", "Table 3"]);
  expect(areaLines()).toEqual(["Terrace", "Garden", "No area"]);
});

it("uses the Turkish names", async () => {
  await open("tr");
  expect(tabNames()[0]).toBe("Tümü, 3 masa");
  expect(areaLines()[2]).toBe("Salonsuz");
  expect(screen.getByRole("tablist", { name: "Salonlar" })).toBeTruthy();
});

it("keeps the open tab in the address and carries it to the order", async () => {
  await open();
  fireEvent.click(screen.getByRole("tab", { name: /^Garden/ }));
  expect(window.location.search).toBe("?area=area-g");
  expect(cards()).toEqual(["Table 2"]);
  // The tab already says it.
  expect(areaLines()).toEqual([null]);
  expect(
    screen.getByRole("tabpanel", { name: /^Garden/ }).textContent,
  ).toContain("Table 2");
  fireEvent.click(screen.getByRole("button", { name: /^Table 2,/ }));
  expect(push).toHaveBeenCalledWith("/tables/2/order?area=area-g");

  fireEvent.click(screen.getByRole("tab", { name: /^All/ }));
  expect(window.location.search).toBe("");
});

it("opens the tab of the address, and the first one when it is gone", async () => {
  window.history.replaceState(null, "", "/en/tables?area=area-g");
  await open();
  expect(selected()).toMatch(/^Garden/);
  cleanup();
  window.history.replaceState(null, "", "/en/tables?area=deleted");
  const { container } = await open();
  expect(selected()).toMatch(/^All/);
  // An id belongs in the address only.
  expect(container.innerHTML).not.toContain("deleted");
});

it("leaves All when the last table gets an area", async () => {
  await open();
  tables = tables.map((table) => ({ ...table, areaId: "area-g" }) as Table);
  await act(() =>
    queryClient.invalidateQueries({ queryKey: tableKeys.all("business-1") }),
  );
  await waitFor(() =>
    expect(tabNames()).toEqual(["Terrace, 0 tables", "Garden, 3 tables"]),
  );
  expect(selected()).toMatch(/^Terrace/);
  expect(screen.getByText("No tables in this area")).toBeTruthy();
});

it("shows a group whole in both areas, with their names", async () => {
  const group = { id: "g", version: 1, tableIds: ["1", "2"] };
  tables = [
    tableRow("1", { areaId: "area-t", group }),
    tableRow("2", { areaId: "area-g", group }),
    tableRow("3", { areaId: "area-g" }),
  ];
  await open();
  expect(selected()).toMatch(/^Terrace/);
  expect(cards()).toEqual(["Table 1 + Table 2"]);
  expect(areaLines()).toEqual(["Terrace + Garden"]);
  fireEvent.click(screen.getByRole("tab", { name: /^Garden/ }));
  expect(cards()).toEqual(["Table 1 + Table 2", "Table 3"]);
  expect(areaLines()).toEqual(["Terrace + Garden", null]);
});

it("tells two areas with the same name apart", async () => {
  areas = [TERRACE, { id: "area-g", name: "Terrace" }];
  await open();
  fireEvent.click(screen.getAllByRole("tab", { name: /^Terrace/ })[1]!);
  expect(cards()).toEqual(["Table 2"]);
});

it("shows a sale without a table on every tab", async () => {
  server.use(pagedList("/bills", () => [billRow("s1", [])]));
  await open();
  fireEvent.click(screen.getByRole("tab", { name: /^Garden/ }));
  expect(cards()).toEqual(["Counter", "Table 2"]);
});

it("moves between tabs with the arrow keys", async () => {
  await open();
  const row = screen.getByRole("tablist");
  fireEvent.keyDown(row, { key: "ArrowLeft" });
  expect(selected()).toMatch(/^Garden/);
  expect(document.activeElement?.getAttribute("aria-label")).toMatch(/^Garden/);
  fireEvent.keyDown(row, { key: "ArrowRight" });
  expect(selected()).toMatch(/^All/);
  expect(
    within(row)
      .getAllByRole("tab")
      .map((tab) => tab.tabIndex),
  ).toEqual([0, -1, -1]);
});

it("keeps serving when only the areas fail to load", async () => {
  server.use(
    http.get(`${V1}/table-areas`, () =>
      HttpResponse.json(
        { error: { code: "INTERNAL_ERROR", message: "x" } },
        { status: 500 },
      ),
    ),
  );
  renderWithProviders(<TablesPageContent />);
  // The query retries once before it gives up.
  expect(
    await screen.findByText("The areas could not be loaded.", undefined, {
      timeout: 5000,
    }),
  ).toBeTruthy();
  expect(cards()).toEqual(["Table 1", "Table 2", "Table 3"]);
  expect(screen.queryByRole("tablist")).toBeNull();
});
