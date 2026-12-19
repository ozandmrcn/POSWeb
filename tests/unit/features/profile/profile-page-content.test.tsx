// @vitest-environment jsdom
/*
 * Profile workspace UI tests (Web PLAN 7.3). The screen shows the current user's
 * profile with display name, avatar upload/delete, default avatar library, and
 * AI avatar generation. OWNER additionally sees a staff profiles list and can
 * view individual staff profiles.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, cleanup } from "@testing-library/react";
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
import { waitFor } from "@testing-library/react";
import enMessages from "../../../../messages/en.json";
import { ProfilePageContent } from "@/features/profile/components/profile-page-content";
import { createQueryClient } from "@/lib/query/create-query-client";
import { session } from "@/lib/session/session";
import { server } from "../../api/server";

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/profile",
  Link: ({ children }: { children: ReactNode }) => <span>{children}</span>,
}));

const mockUseSessionState = vi.fn();
const mockUseMe = vi.fn();
const mockUseGetOwnerProfile = vi.fn();
const mockUseGetStaffProfile = vi.fn();
const mockUseListProfileAvatars = vi.fn();
const mockUseUpdateOwnerProfile = vi.fn();
const mockUseUpdateStaffProfile = vi.fn();
const mockUseUploadOwnerAvatar = vi.fn();
const mockUseUploadStaffAvatar = vi.fn();
const mockUseDeleteOwnerAvatar = vi.fn();
const mockUseDeleteStaffAvatar = vi.fn();
const mockUseSelectOwnerAvatar = vi.fn();
const mockUseSelectStaffAvatar = vi.fn();
const mockUseListStaffMembers = vi.fn();
const mockUseGetOwnerStaffProfile = vi.fn();
const mockUseGenerateProfileImage = vi.fn();
const mockUseConfirmProfileImage = vi.fn();
const mockUseListBusinesses = vi.fn();
const mockUseUpdateBusiness = vi.fn();

vi.mock("@/lib/session/use-session-state", () => ({
  useSessionState: () => mockUseSessionState(),
}));

vi.mock("@/features/auth/hooks/use-me", () => ({
  useMe: () => mockUseMe(),
}));

vi.mock("@/features/staff/hooks/staff-profile-hooks", () => ({
  useGetOwnerProfile: () => mockUseGetOwnerProfile(),
  useGetStaffProfile: () => mockUseGetStaffProfile(),
  useListProfileAvatars: () => mockUseListProfileAvatars(),
  useUpdateOwnerProfile: () => mockUseUpdateOwnerProfile(),
  useUpdateStaffProfile: () => mockUseUpdateStaffProfile(),
  useUploadOwnerAvatar: () => mockUseUploadOwnerAvatar(),
  useUploadStaffAvatar: () => mockUseUploadStaffAvatar(),
  useDeleteOwnerAvatar: () => mockUseDeleteOwnerAvatar(),
  useDeleteStaffAvatar: () => mockUseDeleteStaffAvatar(),
  useSelectOwnerAvatar: () => mockUseSelectOwnerAvatar(),
  useSelectStaffAvatar: () => mockUseSelectStaffAvatar(),
  useListStaffMembers: () => mockUseListStaffMembers(),
  useGetOwnerStaffProfile: () => mockUseGetOwnerStaffProfile(),
  useGenerateProfileImage: () => mockUseGenerateProfileImage(),
  useConfirmProfileImage: () => mockUseConfirmProfileImage(),
}));

vi.mock("@/features/businesses/hooks/use-list-businesses", () => ({
  useListBusinesses: () => mockUseListBusinesses(),
}));

vi.mock("@/features/businesses/hooks/use-update-business", () => ({
  useUpdateBusiness: () => mockUseUpdateBusiness(),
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
  mockUseGetOwnerProfile.mockReturnValue({
    data: {
      name: "Test Owner",
      email: "owner@example.test",
      avatarUrl: null,
      defaultAvatarId: null,
    },
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  });
  mockUseGetStaffProfile.mockReturnValue({
    data: null,
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  });
  mockUseListProfileAvatars.mockReturnValue({
    data: {
      data: [
        { id: "latte", url: "https://images.example.test/avatars/latte.png" },
        { id: "mocha", url: "https://images.example.test/avatars/mocha.png" },
      ],
      meta: { nextCursor: null, hasMore: false },
    },
    isLoading: false,
    isError: false,
    isFetching: false,
    refetch: vi.fn(),
  });
  mockUseUpdateOwnerProfile.mockReturnValue({
    mutateAsync: vi.fn().mockResolvedValue({
      name: "Updated Owner",
      email: "owner@example.test",
      avatarUrl: null,
      defaultAvatarId: null,
    }),
    isPending: false,
    isError: false,
    error: null,
    reset: vi.fn(),
  });
  mockUseUpdateStaffProfile.mockReturnValue({
    mutateAsync: vi.fn().mockResolvedValue({}),
    isPending: false,
    isError: false,
    error: null,
    reset: vi.fn(),
  });
  mockUseUploadOwnerAvatar.mockReturnValue({
    mutateAsync: vi.fn().mockResolvedValue({
      name: "Test Owner",
      email: "owner@example.test",
      avatarUrl: "https://images.example.test/avatar.png",
      defaultAvatarId: null,
    }),
    isPending: false,
    isError: false,
    error: null,
    reset: vi.fn(),
  });
  mockUseUploadStaffAvatar.mockReturnValue({
    mutateAsync: vi.fn().mockResolvedValue({}),
    isPending: false,
    isError: false,
    error: null,
    reset: vi.fn(),
  });
  mockUseDeleteOwnerAvatar.mockReturnValue({
    mutateAsync: vi.fn().mockResolvedValue(undefined),
    isPending: false,
    isError: false,
    error: null,
    reset: vi.fn(),
  });
  mockUseDeleteStaffAvatar.mockReturnValue({
    mutateAsync: vi.fn().mockResolvedValue(undefined),
    isPending: false,
    isError: false,
    error: null,
    reset: vi.fn(),
  });
  mockUseSelectOwnerAvatar.mockReturnValue({
    mutateAsync: vi.fn().mockResolvedValue({
      name: "Test Owner",
      email: "owner@example.test",
      avatarUrl: null,
      defaultAvatarId: "latte",
    }),
    isPending: false,
    isError: false,
    error: null,
    reset: vi.fn(),
  });
  mockUseSelectStaffAvatar.mockReturnValue({
    mutateAsync: vi.fn().mockResolvedValue({}),
    isPending: false,
    isError: false,
    error: null,
    reset: vi.fn(),
  });
  mockUseListStaffMembers.mockReturnValue({
    data: {
      data: [
        {
          id: "owner-1",
          name: "Test Owner",
          email: "owner@example.test",
          role: "OWNER",
          isActive: true,
          createdAt: "2026-01-01T09:00:00.000Z",
        },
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
    isSuccess: true,
    refetch: vi.fn(),
  });
  mockUseGetOwnerStaffProfile.mockReturnValue({
    data: {
      name: "Test Cashier",
      email: "cashier@example.test",
      avatarUrl: null,
      defaultAvatarId: "latte",
    },
    isLoading: false,
    isError: false,
    isFetching: false,
    isSuccess: true,
    refetch: vi.fn(),
  });
  mockUseGenerateProfileImage.mockReturnValue({
    mutateAsync: vi.fn().mockResolvedValue({
      previewId: "preview-1",
      previewUrl: "https://images.example.test/preview.png",
      expiresAt: "2026-01-01T10:30:00.000Z",
    }),
    isPending: false,
    isError: false,
    error: null,
    reset: vi.fn(),
  });
  mockUseConfirmProfileImage.mockReturnValue({
    mutateAsync: vi.fn().mockResolvedValue({
      name: "Test Owner",
      email: "owner@example.test",
      avatarUrl: "https://images.example.test/preview.png",
      defaultAvatarId: null,
    }),
    isPending: false,
    isError: false,
    error: null,
    reset: vi.fn(),
  });
  mockUseListBusinesses.mockReturnValue({
    data: {
      data: [
        { businessId: "business-1", businessName: "Cafe Test", role: "OWNER" },
      ],
      meta: { nextCursor: null, hasMore: false },
    },
    isLoading: false,
    isError: false,
    isFetching: false,
    isSuccess: true,
    refetch: vi.fn(),
  });
  mockUseUpdateBusiness.mockReturnValue({
    mutateAsync: vi.fn().mockResolvedValue({
      businessId: "business-1",
      businessName: "Cafe Test Renamed",
      accessLevel: "FULL",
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
        <ProfilePageContent />
      </QueryClientProvider>
    </NextIntlClientProvider>,
  );
}

describe("ProfilePageContent basic behavior", () => {
  it("renders Profile heading for signed-in OWNER on ACTIVE business", async () => {
    renderPage();
    expect(screen.getAllByRole("heading", { name: /Profile/i })).toHaveLength(
      2,
    );
  });

  it("renders display name section with form", async () => {
    renderPage();
    expect(screen.getByLabelText("Display name")).not.toBeNull();
    expect(screen.getByRole("button", { name: /^Save$/i })).not.toBeNull();
  });

  it("renders avatar section with upload and default library", async () => {
    renderPage();
    expect(screen.getByText("Avatar")).not.toBeNull();
    expect(screen.getByText("Upload avatar")).not.toBeNull();
    expect(screen.getByText("Default avatar library")).not.toBeNull();
    expect(screen.getByText("latte")).not.toBeNull();
    expect(screen.getByText("mocha")).not.toBeNull();
  });

  it("renders AI avatar section", async () => {
    renderPage();
    expect(screen.getByText("AI Avatar")).not.toBeNull();
    expect(screen.getByLabelText("Prompt")).not.toBeNull();
    expect(screen.getByRole("button", { name: /Generate/i })).not.toBeNull();
  });

  it("renders staff profiles section for OWNER", async () => {
    renderPage();
    expect(screen.getByText("Staff profiles")).not.toBeNull();
    expect(screen.queryByRole("button", { name: /Test Owner/i })).toBeNull();
    expect(
      screen.getByRole("button", { name: /Test Cashier/i }),
    ).not.toBeNull();
    expect(screen.getByRole("button", { name: /Test Waiter/i })).not.toBeNull();
    expect(screen.getByText("Active")).not.toBeNull();
    expect(screen.getByText("Inactive")).not.toBeNull();
  });

  it("shows staff profile detail when a staff member is clicked", async () => {
    renderPage();
    const cashierButton = screen.getByRole("button", { name: /Test Cashier/i });
    fireEvent.click(cashierButton);
    expect(screen.getByText("Test Cashier's profile")).not.toBeNull();
    expect(screen.getByText("Email: cashier@example.test")).not.toBeNull();
    expect(screen.getByText("Default avatar: latte")).not.toBeNull();
  });

  it("hides staff profiles section for non-OWNER roles", async () => {
    mockUseMe.mockReturnValue({
      data: {
        userRole: "CASHIER",
        businessStatus: "ACTIVE",
        businessId: "business-1",
        userName: "Test Cashier",
        userEmail: "cashier@example.test",
        userId: "user-2",
        activeSessionId: "session-2",
        accessEndsAt: null,
        avatarUrl: null,
        defaultAvatarId: null,
      },
      isLoading: false,
      isError: false,
      isFetching: false,
      refetch: vi.fn(),
    });
    mockUseGetStaffProfile.mockReturnValue({
      data: {
        name: "Test Cashier",
        email: "cashier@example.test",
        avatarUrl: null,
        defaultAvatarId: null,
      },
      isLoading: false,
      isError: false,
      isFetching: false,
      isSuccess: true,
      refetch: vi.fn(),
    });
    mockUseGetOwnerProfile.mockReturnValue({
      data: null,
      isLoading: false,
      isError: false,
      isFetching: false,
      isSuccess: true,
      refetch: vi.fn(),
    });

    renderPage();
    // Staff profiles section should not be rendered for CASHIER
    expect(screen.queryByText("Staff profiles")).toBeNull();
  });

  it("renders business settings section for OWNER", async () => {
    renderPage();
    expect(screen.getByText("Business settings")).not.toBeNull();
    expect(screen.getByLabelText("Business name")).not.toBeNull();
    expect(
      screen.getByRole("button", { name: /^Save business$/i }),
    ).not.toBeNull();
  });

  it("prefills business name input with current business name", async () => {
    renderPage();
    expect(screen.getByDisplayValue("Cafe Test")).not.toBeNull();
  });

  it("calls mutateAsync with new name on submit for OWNER", async () => {
    renderPage();
    const input = screen.getByDisplayValue("Cafe Test");
    const form = input.closest("form");
    expect(form).not.toBeNull();
    fireEvent.submit(form!);
    expect(mockUseUpdateBusiness().mutateAsync).toHaveBeenCalledWith({
      businessId: "business-1",
      input: { name: "Cafe Test" },
    });
  });

  it("shows success banner after rename succeeds", async () => {
    renderPage();
    const input = screen.getByDisplayValue("Cafe Test");
    const form = input.closest("form");
    fireEvent.submit(form!);
    await waitFor(() =>
      expect(screen.getByText("Business renamed.")).not.toBeNull(),
    );
  });

  it("shows error banner when rename fails", async () => {
    mockUseUpdateBusiness.mockReturnValue({
      mutateAsync: vi.fn().mockRejectedValue(new Error("boom")),
      isPending: false,
      isError: false,
      error: null,
      reset: vi.fn(),
    });
    renderPage();
    const input = screen.getByDisplayValue("Cafe Test");
    const form = input.closest("form");
    fireEvent.submit(form!);
    await waitFor(() =>
      expect(
        screen.getByText("Something went wrong on our side. Please try again."),
      ).not.toBeNull(),
    );
  });

  it("hides business settings section for non-OWNER roles", async () => {
    mockUseMe.mockReturnValue({
      data: {
        userRole: "CASHIER",
        businessStatus: "ACTIVE",
        businessId: "business-1",
        userName: "Test Cashier",
        userEmail: "cashier@example.test",
        userId: "user-2",
        activeSessionId: "session-2",
        accessEndsAt: null,
        avatarUrl: null,
        defaultAvatarId: null,
      },
      isLoading: false,
      isError: false,
      isFetching: false,
      refetch: vi.fn(),
    });
    mockUseGetStaffProfile.mockReturnValue({
      data: {
        name: "Test Cashier",
        email: "cashier@example.test",
        avatarUrl: null,
        defaultAvatarId: null,
      },
      isLoading: false,
      isError: false,
      isFetching: false,
      isSuccess: true,
      refetch: vi.fn(),
    });
    mockUseGetOwnerProfile.mockReturnValue({
      data: null,
      isLoading: false,
      isError: false,
      isFetching: false,
      isSuccess: true,
      refetch: vi.fn(),
    });

    renderPage();
    expect(screen.queryByText("Business settings")).toBeNull();
  });
});
