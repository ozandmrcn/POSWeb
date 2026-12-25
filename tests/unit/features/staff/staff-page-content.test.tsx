// @vitest-environment jsdom
/*
 * Staff workspace UI tests (Web PLAN 7.1). The screen gates write actions
 * by role and business status: OWNER on an ACTIVE business can invite staff,
 * deactivate/reactivate members, and change roles; non-OWNER or
 * non-ACTIVE status hides writes and shows the read-only banner.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import {
  fireEvent,
  render,
  screen,
  cleanup,
  waitFor,
  within,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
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
import enMessages from "../../../../messages/en.json";
import { StaffPageContent } from "@/features/staff/components/staff-page-content";
import { createQueryClient } from "@/lib/query/create-query-client";
import { session } from "@/lib/session/session";
import { server } from "../../api/server";

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/staff",
  Link: ({ children }: { children: ReactNode }) => <span>{children}</span>,
}));

const mockUseSessionState = vi.fn();
const mockUseMe = vi.fn();
const mockUseListStaffMembers = vi.fn();
const mockUseCreateStaffInvite = vi.fn();
const mockUseDeactivateStaffMember = vi.fn();
const mockUseReactivateStaffMember = vi.fn();
const mockUseChangeStaffRole = vi.fn();
const mockUseListRoles = vi.fn();

vi.mock("@/lib/session/use-session-state", () => ({
  useSessionState: () => mockUseSessionState(),
}));

vi.mock("@/features/auth/hooks/use-me", () => ({
  useMe: () => mockUseMe(),
}));

vi.mock("@/features/businesses/hooks/use-get-business", () => ({
  useGetBusiness: () => ({
    data: { accessLevel: "FULL" },
    isLoading: false,
    isError: false,
  }),
}));

vi.mock("@/features/staff/hooks/staff-profile-hooks", () => ({
  useListStaffMembers: () => mockUseListStaffMembers(),
  useCreateStaffInvite: () => mockUseCreateStaffInvite(),
  useListStaffInvites: () => ({
    data: { data: [], meta: { nextCursor: null, hasMore: false } },
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  }),
  useRevokeStaffInvite: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
  useDeactivateStaffMember: () => mockUseDeactivateStaffMember(),
  useReactivateStaffMember: () => mockUseReactivateStaffMember(),
  useChangeStaffRole: () => mockUseChangeStaffRole(),
}));
vi.mock("@/features/staff/hooks/role-hooks", () => ({
  useListRoles: () => mockUseListRoles(),
  useCreateRole: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateRole: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteRole: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
    variables: null,
  }),
}));

const API_BASE = "http://localhost:3000";

vi.stubEnv("NEXT_PUBLIC_API_URL", API_BASE);

beforeAll(() => server.listen());
beforeEach(() => {
  session.clearSession({ broadcast: false });
  cleanup();
  mockUseSessionState.mockReturnValue({ status: "signed-in" });
  mockUseMe.mockReturnValue({
    data: {
      userRole: "OWNER",
      businessStatus: "ACTIVE",
      businessId: "business-1",
      userName: "Test Owner",
      userEmail: "owner@example.test",
      userId: "user-1",
      activeSessionId: "session-1",
      accessEndsAt: null,
      avatarUrl: null,
      defaultAvatarId: null,
    },
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  });
  mockUseListRoles.mockReturnValue({
    data: { builtInRoles: [], customRoles: [] },
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  });
  mockUseListStaffMembers.mockReturnValue({
    data: {
      data: [
        {
          id: "staff-1",
          name: "Test Cashier",
          email: "cashier@example.test",
          role: "CASHIER",
          isActive: true,
          createdAt: "2026-01-01T10:00:00.000Z",
        },
        {
          id: "staff-2",
          name: "Test Waiter",
          email: "waiter@example.test",
          role: "WAITER",
          isActive: false,
          createdAt: "2026-01-02T10:00:00.000Z",
        },
      ],
      meta: { nextCursor: null, hasMore: false },
    },
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  });
  mockUseListRoles.mockReturnValue({
    data: { builtInRoles: [], customRoles: [] },
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  });
  mockUseCreateStaffInvite.mockReturnValue({
    mutateAsync: vi.fn().mockResolvedValue({
      id: "invite-1",
      code: "CAFE-1234",
      role: "WAITER",
      expiresAt: "2026-01-02T10:00:00.000Z",
    }),
    isPending: false,
    isError: false,
    error: null,
    reset: vi.fn(),
  });
  mockUseDeactivateStaffMember.mockReturnValue({
    mutateAsync: vi.fn().mockResolvedValue(undefined),
    isPending: false,
    isError: false,
    error: null,
    reset: vi.fn(),
  });
  mockUseReactivateStaffMember.mockReturnValue({
    mutateAsync: vi.fn().mockResolvedValue({
      id: "staff-2",
      name: "Test Waiter",
      email: "waiter@example.test",
      role: "WAITER",
      isActive: true,
      createdAt: "2026-01-02T10:00:00.000Z",
    }),
    isPending: false,
    isError: false,
    error: null,
    reset: vi.fn(),
  });
  mockUseChangeStaffRole.mockReturnValue({
    mutateAsync: vi.fn().mockResolvedValue({
      id: "staff-1",
      name: "Test Cashier",
      email: "cashier@example.test",
      role: "WAITER",
      isActive: true,
      createdAt: "2026-01-01T10:00:00.000Z",
    }),
    isPending: false,
    isError: false,
    error: null,
    reset: vi.fn(),
  });
});
afterEach(() => {
  server.resetHandlers();
  cleanup();
});
afterAll(() => {
  server.close();
  vi.unstubAllEnvs();
});

function renderPage() {
  return render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <QueryClientProvider client={createQueryClient()}>
        <StaffPageContent />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

describe("StaffPageContent basic behavior", () => {
  it("renders Staff heading and invite button for signed-in OWNER on ACTIVE business", async () => {
    renderPage();
    expect(
      screen.getAllByRole("heading", { name: /Staff/i }).length,
    ).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: /Invite/i })).not.toBeNull();
    expect(screen.getAllByRole("option", { name: "Owner" }).length).toBe(2);
  });

  it("renders active and inactive staff members in the list", async () => {
    renderPage();
    expect(screen.getByText("Test Cashier")).not.toBeNull();
    expect(screen.getByText("Test Waiter")).not.toBeNull();
    expect(screen.getByText("Active")).not.toBeNull();
    expect(screen.getByText("Inactive")).not.toBeNull();
  });

  it("shows staff list with name and email columns", async () => {
    renderPage();
    const rows = screen.getAllByRole("row");
    expect(rows.length).toBe(3);
    expect(rows[1].textContent).toContain("Test Cashier");
    expect(rows[2].textContent).toContain("Test Waiter");
  });

  it("keeps the generated invite code visible after closing the dialog", async () => {
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: /Invite/i }));
    fireEvent.click(screen.getByRole("button", { name: /Create/i }));

    await waitFor(() => {
      expect(screen.getByText(/CAFE-1234/)).not.toBeNull();
    });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("confirms a deactivation in a dialog, not inside the row", async () => {
    const mutateAsync = vi.fn().mockResolvedValue(undefined);
    mockUseDeactivateStaffMember.mockReturnValue({
      mutateAsync,
      isPending: false,
    });
    renderPage();

    fireEvent.click(screen.getByRole("button", { name: "Deactivate" }));
    const dialog = screen.getByRole("dialog", {
      name: "Deactivate Test Cashier?",
    });
    expect(mutateAsync).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByRole("button", { name: "Deactivate" }));
    await waitFor(() => expect(mutateAsync).toHaveBeenCalledWith("staff-1"));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("lists deactivated members below active ones", () => {
    const member = (id: string, name: string, isActive: boolean) => ({
      id,
      name,
      email: `${id}@example.test`,
      role: "WAITER",
      isActive,
      createdAt: "2026-01-01T10:00:00.000Z",
    });
    mockUseListStaffMembers.mockReturnValue({
      data: {
        data: [
          member("staff-1", "Former Waiter", false),
          member("staff-2", "Current Waiter", true),
        ],
        meta: { nextCursor: null, hasMore: false },
      },
      isSuccess: true,
      refetch: vi.fn(),
    });
    renderPage();

    const rows = screen.getAllByRole("row");
    expect(rows[1].textContent).toContain("Current Waiter");
    expect(rows[2].textContent).toContain("Former Waiter");
  });

  it("orders members by role, with custom roles last", () => {
    const member = (name: string, role: string, customRoleId?: string) => ({
      id: name,
      name,
      email: `${name.length}-${role}@example.test`,
      role,
      customRoleId: customRoleId ?? null,
      isActive: true,
      createdAt: "2026-01-01T10:00:00.000Z",
    });
    mockUseListStaffMembers.mockReturnValue({
      data: {
        data: [
          member("Custom One", "WAITER", "role-1"),
          member("Till One", "CASHIER"),
          member("Floor One", "WAITER"),
          member("Manager One", "MANAGER"),
          member("Owner One", "OWNER"),
        ],
        meta: { nextCursor: null, hasMore: false },
      },
      isSuccess: true,
      refetch: vi.fn(),
    });
    renderPage();

    const names = ["Owner", "Manager", "Floor", "Till", "Custom"];
    const rows = screen.getAllByRole("row").slice(1);
    names.forEach((name, index) => {
      expect(rows[index].textContent).toContain(`${name} One`);
    });
  });
});
