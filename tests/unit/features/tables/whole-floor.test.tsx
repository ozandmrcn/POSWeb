// @vitest-environment jsdom
/*
 * The floor reads every page of tables and open bills (Web PLAN 18.1). A
 * table past the first page would be missing, and a bill past it would make an
 * occupied table look free.
 */
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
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

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/tables",
}));
vi.stubEnv("NEXT_PUBLIC_API_URL", API);

beforeAll(() => server.listen());
beforeEach(() => {
  session.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
  serveMe();
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => {
  server.close();
  vi.unstubAllEnvs();
});

const tables = ["1", "2", "3", "4", "5"].map((id) => tableRow(id));
const bills = [
  billRow("b1", ["1"]),
  billRow("b2", ["2"]),
  billRow("b5", ["5"]),
];

it("shows tables and open bills of every page, also in the pickers", async () => {
  server.use(
    pagedList("/tables", () => tables, 2),
    pagedList("/bills", () => bills, 1),
  );
  const { container } = renderWithProviders(<TablesPageContent />);
  await screen.findByRole("button", { name: /^Table 5, Occupied/ });
  expect(container.querySelectorAll("article")).toHaveLength(5);

  fireEvent.click(screen.getByRole("button", { name: "Table 1 options" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("button", { name: "Move table" }));
  expect(
    within(dialog)
      .getAllByRole("option")
      .map((option) => option.textContent),
  ).toEqual(expect.arrayContaining(["Table 3", "Table 4"]));
});

it.each(["/tables", "/bills"])(
  "shows an error instead of a partial floor when page two of %s fails",
  async (path) => {
    server.use(
      // First: a page without a cursor falls through to the lists below.
      http.get(`${V1}${path}`, ({ request }) =>
        new URL(request.url).searchParams.has("cursor")
          ? HttpResponse.json(
              { error: { code: "INTERNAL_ERROR", message: "x" } },
              { status: 500 },
            )
          : undefined,
      ),
      pagedList("/tables", () => tables, 2),
      pagedList("/bills", () => bills, 1),
    );
    const { container } = renderWithProviders(<TablesPageContent />);
    // The query retries once before it gives up.
    expect(
      await screen.findByText("Could not load the floor.", undefined, {
        timeout: 5000,
      }),
    ).toBeTruthy();
    expect(container.querySelectorAll("article")).toHaveLength(0);
  },
);
