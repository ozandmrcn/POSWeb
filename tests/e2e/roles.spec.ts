/*
 * Custom roles and MANAGER access (Web PLAN 26.3) against the mock backend.
 * The owner creates a custom role with one permission, invites a cashier with
 * it, and that cashier's /tables shows the granted action but not the one that
 * needs the missing permission. Written, not run (owner test session).
 */
import { expect, test, type APIRequestContext } from "@playwright/test";
import { signIn, signInToFloor } from "./helpers";

const MOCK_ORIGIN = `http://localhost:${process.env.MOCK_BACKEND_PORT ?? 3199}`;

const ownerToken = async (request: APIRequestContext, key: string) => {
  const login = await request.post(`${MOCK_ORIGIN}/v1/auth/login`, {
    data: { email: `floor.owner.${key}@demo.cafe`, password: "Demo!2345" },
  });
  expect(login.ok()).toBeTruthy();
  return ((await login.json()) as { accessToken: string }).accessToken;
};

const ownerPost = (
  request: APIRequestContext,
  token: string,
  path: string,
  data: object,
) =>
  request.post(`${MOCK_ORIGIN}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    data,
  });

test("a custom role gates the staff actions a cashier may use", async ({
  page,
  request,
}, testInfo) => {
  const key = `roles-${testInfo.project.name}-${testInfo.retry}`;
  const token = await ownerToken(request, key);
  const roleResponse = await ownerPost(request, token, "/v1/roles", {
    name: "Runner",
    templateRole: "CASHIER",
    permissions: ["TABLES_READ", "TABLES_WRITE"],
  });
  expect(roleResponse.ok()).toBeTruthy();
  const role = (await roleResponse.json()) as { id: string };
  const email = `runner-${key}@demo.cafe`;
  const inviteResponse = await ownerPost(request, token, "/v1/staff-invites", {
    email,
    role: "CASHIER",
    customRoleId: role.id,
  });
  expect(inviteResponse.ok()).toBeTruthy();
  const invite = (await inviteResponse.json()) as { code: string };
  const redeemed = await request.post(
    `${MOCK_ORIGIN}/v1/staff-invites/redeem`,
    {
      data: { code: invite.code, email, password: "Demo!2345", name: "Runner" },
    },
  );
  expect(redeemed.ok()).toBeTruthy();

  // The owner sees the custom role in the roles section.
  await signInToFloor(page, "owner", key);
  await page.goto("/en/staff");
  await expect(page.getByText("Runner", { exact: true }).first()).toBeVisible();

  // The cashier has TABLES_WRITE but not TABLES_REORDER.
  await signIn(page, email);
  await page.goto("/en/tables");
  await expect(page.getByRole("button", { name: "Add table" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Edit order" })).toBeHidden();

  // OWNER-only screens redirect instead of rendering for a non-owner role.
  await page.goto("/en/staff");
  await expect(page).toHaveURL(/\/en\/dashboard$/);
  await expect(page.getByRole("button", { name: "Add staff" })).toBeHidden();
});

test("a manager keeps floor write access without the owner staff screen", async ({
  page,
}, testInfo) => {
  const key = `manager-${testInfo.project.name}-${testInfo.retry}`;
  await signInToFloor(page, "manager", key);
  await page.goto("/en/tables");
  await expect(page.getByRole("heading", { name: /Tables/i })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add table" })).toBeVisible();

  // MANAGER keeps floor writes but cannot open the OWNER-only staff screen.
  await page.goto("/en/staff");
  await expect(page).toHaveURL(/\/en\/dashboard$/);
  await expect(page.getByRole("button", { name: "Add staff" })).toBeHidden();
});
