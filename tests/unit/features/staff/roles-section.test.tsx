// @vitest-environment jsdom
/*
 * Roles section of /staff (Web PLAN 26.2): lists the backend's built-in and
 * custom roles, creates a role pre-filled from a built-in one and reports a
 * duplicate name. Data hooks are mocked; role-hooks has its own MSW tests.
 */
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, describe, expect, it, vi } from "vitest";
import enMessages from "../../../../messages/en.json";
import { RolesSection } from "@/features/staff/components/roles-section";

const create = vi.fn();

vi.mock("@/features/auth/hooks/use-me", () => ({
  useMe: () => ({ data: { userRole: "OWNER" } }),
}));
vi.mock("@/features/permissions/hooks/use-get-permission-catalog", () => ({
  useGetPermissionCatalog: () => ({ data: { permissions: [] } }),
}));
vi.mock("@/features/staff/hooks/role-hooks", () => ({
  useListRoles: () => ({
    data: {
      builtInRoles: [
        {
          role: "MANAGER",
          permissions: ["BILLS_READ"],
          enforceWorkingHours: false,
          isCustomized: false,
        },
      ],
      customRoles: [
        {
          id: "role-1",
          name: "Shift lead",
          templateRole: "MANAGER",
          permissions: [],
          enforceWorkingHours: false,
          memberCount: 2,
          pendingInviteCount: 0,
        },
      ],
    },
  }),
  useCreateRole: () => ({ mutateAsync: create, isPending: false }),
  useUpdateRole: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteRole: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

function renderSection() {
  render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <RolesSection businessId="biz-1" />
    </NextIntlClientProvider>,
  );
}

describe("RolesSection", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("creates a role from the manager's permissions", async () => {
    create.mockResolvedValue({});
    renderSection();
    expect(screen.getByText("Shift lead")).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Add role" }));
    fireEvent.change(screen.getByLabelText("Role name"), {
      target: { value: "Runner" },
    });
    fireEvent.change(screen.getByLabelText("Template"), {
      target: { value: "MANAGER" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() =>
      expect(create).toHaveBeenCalledWith({
        name: "Runner",
        templateRole: "MANAGER",
        permissions: ["BILLS_READ"],
        enforceWorkingHours: false,
      }),
    );
  });

  it("links a built-in role to its own permissions tab", () => {
    renderSection();

    expect(
      screen
        .getByRole("link", { name: "Edit permissions" })
        .getAttribute("href"),
    ).toContain("/staff/permissions?role=manager");
  });

  it("explains a duplicate name", async () => {
    create.mockRejectedValue({ status: 409 });
    renderSection();

    fireEvent.click(screen.getByRole("button", { name: "Add role" }));
    fireEvent.change(screen.getByLabelText("Role name"), {
      target: { value: "Shift lead" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    expect(
      await screen.findByText(enMessages.RolesSection.errors.duplicate),
    ).not.toBeNull();
  });
});
