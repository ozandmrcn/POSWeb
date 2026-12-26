// @vitest-environment jsdom
/*
 * Managing table areas in the settings (Web PLAN 18.4): each action with its
 * request and refusals, and each permission on its own.
 */
import {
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
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { AreaSettings } from "@/features/tables/components/area-settings";
import type { MeResponse, PermissionKey, Table } from "@/lib/api/types";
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

vi.stubEnv("NEXT_PUBLIC_API_URL", API);

let areas: { id: string; name: string }[];
let tables: Table[];
let writes: { method: string; path: string; body: unknown }[];

beforeAll(() => server.listen());
beforeEach(() => {
  session.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
  areas = [
    { id: "a1", name: "Terrace" },
    { id: "a2", name: "Garden" },
  ];
  tables = [
    tableRow("1", { areaId: "a1" }),
    tableRow("2", { areaId: "a2" }),
    tableRow("3", { areaId: null }),
  ];
  writes = [];
  serveMe();
  server.use(
    pagedList("/tables", () => tables),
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

/** Records writes below `/table-areas` and answers like the backend. */
const accept = () =>
  server.use(
    ...["/table-areas", "/table-areas/:id"].map((path) =>
      http.all(`${V1}${path}`, async ({ request }) => {
        if (request.method === "GET") return undefined;
        const text = await request.text();
        const body = text ? (JSON.parse(text) as object) : null;
        writes.push({
          method: request.method,
          path: new URL(request.url).pathname.replace("/v1/table-areas", ""),
          body,
        });
        return request.method === "DELETE"
          ? new HttpResponse(null, { status: 204 })
          : HttpResponse.json({ id: "a9", name: "x", data: areas, ...body });
      }),
    ),
  );
const refuse = (status: number, code: string) =>
  server.use(
    ...["/table-areas", "/table-areas/:id"].map((path) =>
      http.all(`${V1}${path}`, ({ request }) =>
        request.method === "GET"
          ? undefined
          : HttpResponse.json({ error: { code, message: code } }, { status }),
      ),
    ),
  );

const open = async (me?: Partial<MeResponse>) => {
  if (me) serveMe(me);
  renderWithProviders(<AreaSettings />);
  await screen.findByRole("heading", { name: "Areas" });
  await screen.findAllByRole("listitem");
};
const button = (name: string | RegExp) =>
  screen.getByRole<HTMLButtonElement>("button", { name });

describe("actions", () => {
  it("adds an area with a trimmed name", async () => {
    accept();
    await open();
    expect(button("Add area").disabled).toBe(true);
    const input = screen.getByLabelText<HTMLInputElement>("Area name");
    expect(input.maxLength).toBe(80);
    fireEvent.change(input, { target: { value: "  Roof " } });
    fireEvent.click(button("Add area"));
    await waitFor(() =>
      expect(writes).toEqual([
        { method: "POST", path: "", body: { name: "Roof" } },
      ]),
    );
    await waitFor(() => expect(input.value).toBe(""));
  });

  it("renames an area", async () => {
    accept();
    await open();
    fireEvent.click(button("Rename Garden"));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Area name"), {
      target: { value: "Patio" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(writes).toEqual([
      { method: "PATCH", path: "/a2", body: { name: "Patio" } },
    ]);
  });

  it("sends the full order when an area moves", async () => {
    areas.push({ id: "a3", name: "Hall" });
    accept();
    await open();
    fireEvent.keyDown(button("Drag Terrace"), { key: "ArrowUp" });
    fireEvent.keyDown(button("Drag Terrace"), { key: "ArrowDown" });
    await waitFor(() =>
      expect(writes).toEqual([
        {
          method: "PUT",
          path: "/order",
          body: { areaIds: ["a2", "a1", "a3"] },
        },
      ]),
    );
  });

  it("names the area and its tables before deleting", async () => {
    accept();
    await open();
    fireEvent.click(button("Delete Terrace"));
    const dialog = await screen.findByRole("dialog");
    expect(dialog.textContent).toContain("Delete Terrace?");
    expect(dialog.textContent).toContain("1 table will have no area.");
    expect(dialog.textContent).toContain("open bills stay");
    expect(writes).toEqual([]);
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Delete area" }),
    );
    await waitFor(() =>
      expect(writes).toEqual([{ method: "DELETE", path: "/a1", body: null }]),
    );
  });

  it("adds and takes out tables, showing where each one is", async () => {
    accept();
    await open();
    fireEvent.click(button("Choose the tables of Terrace"));
    const dialog = await screen.findByRole("dialog");
    const boxes = within(dialog).getAllByRole<HTMLInputElement>("checkbox");
    expect(boxes.map((box) => box.checked)).toEqual([true, false, false]);
    expect(boxes.map((box) => box.closest("label")!.textContent)).toEqual([
      "Table 1Terrace",
      "Table 2Garden",
      "Table 3No area",
    ]);
    const save = within(dialog).getByRole<HTMLButtonElement>("button", {
      name: "Save",
    });
    expect(save.disabled).toBe(true);
    boxes.forEach((box) => fireEvent.click(box));
    fireEvent.click(save);
    await waitFor(() =>
      expect(writes).toEqual([
        {
          method: "POST",
          path: "/assign",
          body: { areaId: "a1", tableIds: ["2", "3"] },
        },
        {
          method: "POST",
          path: "/assign",
          body: { areaId: null, tableIds: ["1"] },
        },
      ]),
    );
  });

  it("tells two areas with the same name apart", async () => {
    areas[1]!.name = "Terrace";
    accept();
    await open();
    fireEvent.click(
      screen.getAllByRole("button", { name: "Delete Terrace" })[1]!,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Delete area" }));
    await waitFor(() => expect(writes[0]?.path).toBe("/a2"));
  });
});

describe("refusals", () => {
  it("reloads and explains an order that is out of date", async () => {
    refuse(409, "CONFLICT");
    await open();
    areas = [...areas, { id: "a3", name: "Hall" }];
    fireEvent.keyDown(button("Drag Garden"), { key: "ArrowUp" });
    expect(await screen.findByText(/set the order again/)).toBeTruthy();
    expect(await screen.findByText("Hall")).toBeTruthy();
  });

  it.each([
    [404, "NOT_FOUND", /was deleted on another device/],
    [403, "FORBIDDEN", /not allowed to do this/],
    [403, "ACCESS_READ_ONLY", /read-only/],
    [500, "INTERNAL_ERROR", /could not be/],
  ])("explains %i %s in every dialog", async (status, code, message) => {
    refuse(status, code);
    await open();
    for (const [opener, confirm] of [
      ["Rename Terrace", "Save"],
      ["Delete Terrace", "Delete area"],
      ["Choose the tables of Terrace", "Save"],
    ] as const) {
      fireEvent.click(button(opener));
      const dialog = await screen.findByRole("dialog");
      const box = within(dialog).queryAllByRole("checkbox")[2];
      if (box) fireEvent.click(box);
      fireEvent.click(within(dialog).getByRole("button", { name: confirm }));
      const text = (await within(dialog).findByRole("alert")).textContent;
      expect(text).toMatch(message);
      // Ids are for the address only.
      expect(text).not.toContain("a1");
      fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    }
  });

  it("offers a retry when the areas cannot be loaded", async () => {
    server.use(
      http.get(`${V1}/table-areas`, () =>
        HttpResponse.json(
          { error: { code: "INTERNAL_ERROR", message: "x" } },
          { status: 500 },
        ),
      ),
    );
    renderWithProviders(<AreaSettings />);
    expect(
      await screen.findByRole(
        "button",
        { name: "Try again" },
        { timeout: 5000 },
      ),
    ).toBeTruthy();
  });
});

describe("permissions", () => {
  const ACTIONS: [PermissionKey, RegExp][] = [
    ["TABLE_AREAS_CREATE", /^Add area/],
    ["TABLE_AREAS_UPDATE", /^Rename /],
    ["TABLE_AREAS_DELETE", /^Delete /],
    ["TABLE_AREAS_REORDER", /^(Move|Drag) /],
    ["TABLE_AREAS_ASSIGN", /^Choose the tables/],
  ];

  it.each(ACTIONS)("%s alone shows only its own action", async (key, own) => {
    const member = staffMember("CASHIER", key);
    // Share codes have their own permissions and their own button.
    member.permissions = member.permissions.filter(
      (item) => !item.startsWith("SHARE_CODES_"),
    );
    await open(member);
    const names = screen
      .getAllByRole("button")
      .map((item) => item.getAttribute("aria-label") ?? item.textContent!);
    expect(names.length).toBeGreaterThan(0);
    expect(names.filter((name) => !own.test(name))).toEqual([]);
  });

  it.each<[string, Partial<MeResponse>]>([
    ["a cashier without the permissions", staffMember("CASHIER")],
    ["an owner of a read-only business", { businessStatus: "CANCELLED" }],
  ])("is hidden for %s", async (_name, me) => {
    let asked = 0;
    serveMe(me);
    server.events.on("request:end", () => {
      asked += 1;
    });
    const { container } = renderWithProviders(<AreaSettings />);
    await waitFor(() => expect(asked).toBeGreaterThan(0));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(container.innerHTML).toBe("");
    server.events.removeAllListeners();
  });
});
