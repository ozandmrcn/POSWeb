// @vitest-environment jsdom
/*
 * The area field of the add and edit table dialog (Web PLAN 18.4). The backend
 * refuses any `areaId` without the assign permission, so what is sent matters.
 */
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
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
import { TablesPageContent } from "@/features/tables/components/tables-page-content";
import type { MeResponse } from "@/lib/api/types";
import { session } from "@/lib/session/session";
import { server } from "../../api/server";
import { staffMember } from "../permissions/role-permissions";
import {
  API,
  V1,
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

let areas: { id: string; name: string }[];
let sent: unknown[];

beforeAll(() => server.listen());
beforeEach(() => {
  window.history.replaceState(null, "", "/en/tables?area=a2");
  session.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
  areas = [
    { id: "a1", name: "Terrace" },
    { id: "a2", name: "Garden" },
  ];
  sent = [];
  const record = async ({ request }: { request: Request }) => {
    sent.push(await request.json());
    return HttpResponse.json(tableRow("9"), { status: 201 });
  };
  server.use(
    pagedList("/tables", () => [
      tableRow("1", { areaId: "a1" }),
      tableRow("2", { areaId: "a2" }),
      tableRow("3", { areaId: null }),
    ]),
    pagedList("/bills", () => []),
    pagedList("/table-areas", () => areas),
    http.post(`${V1}/tables`, record),
    http.patch(`${V1}/tables/:id`, record),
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

const open = async (me: Partial<MeResponse> = {}) => {
  serveMe(me);
  renderWithProviders(<TablesPageContent />);
  await screen.findByRole("button", { name: "Add table" });
};
const field = () =>
  screen.queryByRole<HTMLSelectElement>("combobox", { name: "Area" });
const addTable = async (name: string) => {
  fireEvent.click(screen.getByRole("button", { name: "Add table" }));
  fireEvent.change(await screen.findByLabelText("Table name"), {
    target: { value: name },
  });
};
const save = () => {
  fireEvent.click(screen.getByRole("button", { name: "Save table" }));
};

it("puts a new table into the open area", async () => {
  await open();
  await addTable("New");
  expect(field()!.value).toBe("a2");
  save();
  await waitFor(() => expect(sent).toEqual([{ name: "New", areaId: "a2" }]));
});

it("leaves the area out when none is chosen", async () => {
  await open();
  await addTable("New");
  fireEvent.change(field()!, { target: { value: "" } });
  save();
  await waitFor(() => expect(sent).toEqual([{ name: "New" }]));
});

it("never sends an area without the permission, and says so", async () => {
  await open(staffMember("CASHIER"));
  await addTable("New");
  expect(field()).toBeNull();
  expect(screen.getByText(/new table will have no area/)).toBeTruthy();
  save();
  await waitFor(() => expect(sent).toEqual([{ name: "New" }]));
});

it("has no area field while the cafe has no area", async () => {
  areas = [];
  await open();
  await addTable("New");
  expect(field()).toBeNull();
  expect(screen.queryByText(/new table will have no area/)).toBeNull();
});

it.each([
  // Unchanged: a rename must not need the assign permission.
  [undefined, {}],
  ["", { areaId: null }],
  ["a1", { areaId: "a1" }],
])(
  "sends area %s of an edited table only as a change",
  async (value, extra) => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Table 2 options" }));
    fireEvent.click(await screen.findByRole("button", { name: "Edit table" }));
    await waitFor(() => expect(field()!.value).toBe("a2"));
    if (value !== undefined) fireEvent.change(field()!, { target: { value } });
    save();
    await waitFor(() =>
      expect(sent).toEqual([
        { name: "Table 2", seats: 4, isActive: true, ...extra },
      ]),
    );
  },
);

it("explains an area that was deleted elsewhere and forgets it", async () => {
  server.use(
    http.post(`${V1}/tables`, () =>
      HttpResponse.json(
        { error: { code: "NOT_FOUND", message: "x" } },
        { status: 404 },
      ),
    ),
  );
  await open();
  await addTable("New");
  areas = [{ id: "a1", name: "Terrace" }];
  save();
  expect(await screen.findByText(/area was deleted/)).toBeTruthy();
  await waitFor(() => expect(field()!.value).toBe(""));
});

it("links to the area settings only for users who may change areas", async () => {
  await open(staffMember("CASHIER"));
  expect(screen.queryByRole("button", { name: "Manage areas" })).toBeNull();
  cleanup();
  await open(staffMember("CASHIER", "TABLE_AREAS_UPDATE"));
  fireEvent.click(screen.getByRole("button", { name: "Manage areas" }));
  expect(push).toHaveBeenCalledWith("/settings#areas");
});
