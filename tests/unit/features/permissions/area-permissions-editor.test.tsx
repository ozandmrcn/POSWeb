// @vitest-environment jsdom
/*
 * The owner can hand each table area permission to a role on its own (Web
 * PLAN 18.2). The editor draws the backend catalog, so new keys need no UI.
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
import { RolePermissionEditor } from "@/features/permissions/components/role-permissions-editor";
import { PERMISSION_KEYS } from "@/features/permissions/permissions-schemas";
import { session } from "@/lib/session/session";
import { server } from "../../api/server";
import enMessages from "../../../../messages/en.json";
import { API, V1, renderWithProviders } from "../tables/floor-harness";
import { DEFAULT_PERMISSIONS } from "./role-permissions";

vi.stubEnv("NEXT_PUBLIC_API_URL", API);
beforeAll(() => server.listen());
beforeEach(() => {
  session.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
});
afterEach(() => {
  cleanup();
  server.resetHandlers();
});
afterAll(() => {
  server.close();
  vi.unstubAllEnvs();
});

const AREA_KEYS = PERMISSION_KEYS.filter((key) =>
  key.startsWith("TABLE_AREAS_"),
);

it.each(AREA_KEYS)("switches %s on by itself", async (key) => {
  const saved: string[][] = [];
  const config = {
    role: "CASHIER",
    permissions: DEFAULT_PERMISSIONS.CASHIER,
    enforceWorkingHours: false,
    isCustomized: false,
  };
  server.use(
    http.get(`${V1}/permissions/roles`, () =>
      HttpResponse.json({ builtInRoles: [config], customRoles: [] }),
    ),
    http.all(`${V1}/permissions/roles/CASHIER`, async ({ request }) => {
      if (request.method === "GET") return HttpResponse.json(config);
      const body = (await request.json()) as { permissions: string[] };
      saved.push(body.permissions);
      return HttpResponse.json({ ...config, ...body, isCustomized: true });
    }),
  );
  renderWithProviders(
    <RolePermissionEditor
      role="CASHIER"
      businessId="business-1"
      readOnly={false}
      catalog={{
        defaults: DEFAULT_PERMISSIONS as never,
        permissions: AREA_KEYS.map((item) => ({
          key: item,
          group: "Tables",
          description: `Allows ${item}`,
        })),
      }}
    />,
  );
  const box = await screen.findByRole<HTMLInputElement>("checkbox", {
    // The editor shows its own translated label, not the catalog's text.
    name: new RegExp(enMessages.Permissions.keys[key as "TABLE_AREAS_CREATE"]),
  });
  expect(box.checked).toBe(false);
  fireEvent.click(box);
  fireEvent.click(screen.getByRole("button", { name: /save/i }));
  await waitFor(() => expect(saved).toHaveLength(1));
  expect(saved[0]!.filter((item) => item.startsWith("TABLE_AREAS_"))).toEqual([
    key,
  ]);
});
