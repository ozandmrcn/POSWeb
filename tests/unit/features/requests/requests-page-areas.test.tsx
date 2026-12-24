// @vitest-environment jsdom
/* Table requests name the area of a table (Web PLAN 18.5). */
import { cleanup, screen } from "@testing-library/react";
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
import { RequestsPageContent } from "@/features/requests/components/requests-page-content";
import { session } from "@/lib/session/session";
import { server } from "../../api/server";
import {
  API,
  V1,
  pagedList,
  renderWithProviders,
  serveMe,
  tableRow,
} from "../tables/floor-harness";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a>{children}</a>,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/requests",
}));
vi.stubEnv("NEXT_PUBLIC_API_URL", API);

beforeAll(() => server.listen());
beforeEach(() => {
  session.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
  serveMe();
  server.use(
    pagedList("/bills", () => []),
    http.get(`${V1}/table-requests`, () =>
      HttpResponse.json({
        data: [],
        meta: { nextCursor: null, hasMore: false },
      }),
    ),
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

const sameNames = (withAreas: boolean) => [
  tableRow("1", { name: "Table 1", areaId: withAreas ? "a1" : null }),
  tableRow("2", { name: "Table 1", areaId: withAreas ? "a2" : null }),
];

it("tells two tables with the same name apart by their area", async () => {
  server.use(
    pagedList("/tables", () => sameNames(true)),
    pagedList("/table-areas", () => [
      { id: "a1", name: "Terrace" },
      { id: "a2", name: "Garden" },
    ]),
  );
  renderWithProviders(<RequestsPageContent />);
  expect(
    await screen.findByRole("option", { name: "Terrace · Table 1" }),
  ).toBeTruthy();
  expect(screen.getByRole("option", { name: "Garden · Table 1" })).toBeTruthy();
});

it("shows bare names while the cafe has no area", async () => {
  server.use(pagedList("/tables", () => sameNames(false)));
  renderWithProviders(<RequestsPageContent />);
  expect(
    await screen.findAllByRole("option", { name: "Table 1" }),
  ).toHaveLength(2);
});
