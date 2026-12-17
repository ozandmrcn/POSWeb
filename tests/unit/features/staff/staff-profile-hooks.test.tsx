// @vitest-environment jsdom
/*
 * Staff/profile hook tests (Web PLAN 3.1h). MSW exercises the real API client
 * path and verifies the endpoint groups use tenant-scoped query keys.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { File as NodeFile } from "node:buffer";
import type { ReactNode } from "react";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient } from "@/lib/api/client";
import { createQueryClient } from "@/lib/query/create-query-client";
import { SessionManager } from "@/lib/session/session";
import { staffKeys } from "@/features/staff/keys";
import {
  useChangeStaffRole,
  useConfirmProfileImage,
  useCreateStaffInvite,
  useDeactivateStaffMember,
  useGenerateProfileImage,
  useGetOwnerProfile,
  useGetOwnerStaffProfile,
  useListProfileAvatars,
  useListStaffMembers,
  useRedeemStaffInvite,
  useReactivateStaffMember,
  useUpdateOwnerProfile,
  useUploadOwnerAvatar,
} from "@/features/staff/hooks/staff-profile-hooks";
import { server } from "../../api/server";

const BUSINESS_ID = "business-1";

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function signedInManager() {
  const manager = new SessionManager({
    locks: null,
    channelFactory: null,
    refreshFn: async () => null,
    logoutFn: async () => undefined,
  });
  manager.adoptTokens({ accessToken: "access-1", expiresIn: 900 });
  return manager;
}

function wrapper() {
  const queryClient = createQueryClient();
  return function TestWrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
}

function options() {
  const manager = signedInManager();
  return {
    manager,
    client: createApiClient({
      baseUrl: "http://localhost:3000",
      getAccessToken: () => manager.getAccessToken(),
    }),
    businessId: BUSINESS_ID,
  };
}

describe("staff keys", () => {
  it("keeps tenant and pagination values in the member key", () => {
    expect(
      staffKeys.members(BUSINESS_ID, { limit: 20, cursor: "next" }),
    ).toEqual(["business", BUSINESS_ID, "staff", "members", "next", 20]);
  });
});

describe("staff and profile hooks", () => {
  it("reads staff members, avatars and owner profile through MSW", async () => {
    const hookOptions = options();
    const members = renderHook(() => useListStaffMembers(hookOptions), {
      wrapper: wrapper(),
    });
    const avatars = renderHook(() => useListProfileAvatars(hookOptions), {
      wrapper: wrapper(),
    });
    const profile = renderHook(() => useGetOwnerProfile(hookOptions), {
      wrapper: wrapper(),
    });

    await waitFor(() => expect(members.result.current.isSuccess).toBe(true));
    await waitFor(() => expect(avatars.result.current.isSuccess).toBe(true));
    await waitFor(() => expect(profile.result.current.isSuccess).toBe(true));
    expect(members.result.current.data?.data[0]?.role).toBe("CASHIER");
    expect(avatars.result.current.data?.data[0]?.id).toBe("latte");
    expect(profile.result.current.data?.email).toBe("owner@example.test");
  });

  it("runs invite and staff role mutations", async () => {
    const hookOptions = options();
    const invite = renderHook(() => useCreateStaffInvite(hookOptions), {
      wrapper: wrapper(),
    });
    const redeem = renderHook(() => useRedeemStaffInvite(hookOptions), {
      wrapper: wrapper(),
    });
    const role = renderHook(() => useChangeStaffRole(hookOptions), {
      wrapper: wrapper(),
    });

    expect(
      (await invite.result.current.mutateAsync({ role: "WAITER" })).code,
    ).toBe("CAFE-1234");
    expect(
      (
        await redeem.result.current.mutateAsync({
          code: "CAFE-1234",
          name: "New Waiter",
          email: "new@example.test",
          password: "password",
        })
      ).role,
    ).toBe("WAITER");
    expect(
      (
        await role.result.current.mutateAsync({
          staffMemberId: "staff-1",
          input: { role: "WAITER" },
        })
      ).role,
    ).toBe("WAITER");
  });

  it("runs deactivate staff member mutation", async () => {
    const hookOptions = options();
    const deactivate = renderHook(() => useDeactivateStaffMember(hookOptions), {
      wrapper: wrapper(),
    });
    const result = await deactivate.result.current.mutateAsync("staff-1");
    expect(result).toBeUndefined();
  });

  it("runs reactivate staff member mutation", async () => {
    const hookOptions = options();
    const reactivate = renderHook(() => useReactivateStaffMember(hookOptions), {
      wrapper: wrapper(),
    });
    const result = await reactivate.result.current.mutateAsync("staff-2");
    expect(result?.id).toBe("staff-2");
    expect(result?.isActive).toBe(true);
  });

  it("supports profile update, upload, owner staff lookup and AI avatar flow", async () => {
    const hookOptions = options();
    const update = renderHook(() => useUpdateOwnerProfile(hookOptions), {
      wrapper: wrapper(),
    });
    const upload = renderHook(() => useUploadOwnerAvatar(hookOptions), {
      wrapper: wrapper(),
    });
    const staffProfile = renderHook(
      () => useGetOwnerStaffProfile("staff-1", hookOptions),
      { wrapper: wrapper() },
    );
    const generate = renderHook(() => useGenerateProfileImage(hookOptions), {
      wrapper: wrapper(),
    });
    const confirm = renderHook(() => useConfirmProfileImage(hookOptions), {
      wrapper: wrapper(),
    });

    expect(
      (await update.result.current.mutateAsync({ name: "Updated Owner" })).name,
    ).toBe("Updated Owner");
    expect(
      (
        await upload.result.current.mutateAsync(
          new NodeFile(["avatar"], "avatar.png", {
            type: "image/png",
          }) as unknown as File,
        )
      ).avatarUrl,
    ).toContain("upload");
    expect((await staffProfile.result.current.refetch()).data?.email).toBe(
      "cashier@example.test",
    );
    const preview = await generate.result.current.mutateAsync({
      prompt: "Smiling barista",
    });
    expect(
      (
        await confirm.result.current.mutateAsync({
          previewId: preview.previewId,
        })
      ).avatarUrl,
    ).toContain("preview");
  });
});
