/*
 * Staff and profile endpoint hooks (Web PLAN 3.1h, decision D7).
 *
 * Components use these hooks instead of calling fetch or the API client. Read
 * endpoints replay once through the session manager after a 401; mutations
 * keep backend authorization and access-level decisions authoritative. The
 * avatar upload hooks deliberately pass FormData without a Content-Type so
 * fetch can add the multipart boundary.
 */
"use client";

import {
  mutationOptions,
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api/client";
import type {
  AcceptStaffInviteRequest,
  AcceptStaffInviteResponse,
  ChangeStaffRoleRequest,
  ConfirmProfileImagePreviewRequest,
  CreateStaffInviteRequest,
  GenerateProfileImageRequest,
  ListProfileAvatarsResponse,
  ListStaffInvitesResponse,
  ListStaffMembersResponse,
  Profile,
  ProfileImagePreview,
  SelectDefaultAvatarRequest,
  StaffInvite,
  StaffInviteCodeRequest,
  StaffInvitePreview,
  StaffMember,
  UpdateProfileNameRequest,
} from "@/lib/api/types";
import {
  createAuthenticatedClient,
  session as defaultSession,
  type SessionManager,
} from "@/lib/session/session";
import { staffKeys, type StaffListParams } from "../keys";

export interface StaffHookOptions {
  client?: ApiClient;
  manager?: SessionManager;
  businessId?: string | null;
  enabled?: boolean;
}

export interface ListStaffMembersOptions
  extends StaffHookOptions, StaffListParams {
  enabled?: boolean;
}

function getContext(options: StaffHookOptions) {
  const manager = options.manager ?? defaultSession;
  return {
    manager,
    client: options.client ?? createAuthenticatedClient(manager),
  };
}

function invalidateStaff(
  queryClient: ReturnType<typeof useQueryClient>,
  businessId: string | null,
) {
  return queryClient.invalidateQueries({ queryKey: staffKeys.all(businessId) });
}

export function useCreateStaffInvite(options: StaffHookOptions = {}) {
  const context = getContext(options);
  const queryClient = useQueryClient();
  const businessId = options.businessId ?? null;
  return useMutation(
    mutationOptions({
      mutationKey: staffKeys.invite(businessId),
      mutationFn: (input: CreateStaffInviteRequest) =>
        context.client.post<StaffInvite>("/v1/staff-invites", input),
      onSuccess: () =>
        queryClient.invalidateQueries({
          queryKey: staffKeys.all(businessId),
        }),
    }),
  );
}

export function listStaffInvitesQueryOptions(
  options: ListStaffMembersOptions = {},
) {
  const { manager, client } = getContext(options);
  return queryOptions({
    queryKey: staffKeys.pendingInvites(options.businessId ?? null, options),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<ListStaffInvitesResponse>("/v1/staff-invites", {
            query: { limit: options.limit, cursor: options.cursor },
            signal,
          }),
        { method: "GET" },
      ),
  });
}

export function useListStaffInvites(options: ListStaffMembersOptions = {}) {
  return useQuery({
    ...listStaffInvitesQueryOptions(options),
    enabled: options.enabled ?? true,
  });
}

export function useRevokeStaffInvite(options: StaffHookOptions = {}) {
  const context = getContext(options);
  const queryClient = useQueryClient();
  const businessId = options.businessId ?? null;
  return useMutation(
    mutationOptions({
      mutationKey: staffKeys.revokeInvite(businessId),
      mutationFn: (inviteId: string) =>
        context.manager.withSessionRetry(
          () => context.client.delete<void>(`/v1/staff-invites/${inviteId}`),
          { method: "DELETE" },
        ),
      onSuccess: () => invalidateStaff(queryClient, businessId),
    }),
  );
}

export function usePreviewStaffInvite(options: StaffHookOptions = {}) {
  const context = getContext(options);
  return useMutation(
    mutationOptions({
      // Never put the invite code in a query key, URL, or log: it goes only in the POST body.
      mutationKey: staffKeys.invitePreview(options.businessId ?? null),
      mutationFn: (input: StaffInviteCodeRequest) =>
        context.client.post<StaffInvitePreview>(
          "/v1/staff-invites/preview",
          input,
          { withAuth: false },
        ),
    }),
  );
}

export function useAcceptStaffInvite(options: StaffHookOptions = {}) {
  const context = getContext(options);
  return useMutation(
    mutationOptions({
      // Never put the invite code in a query key, URL, or log: it goes only in the POST body.
      mutationKey: staffKeys.inviteAccept(options.businessId ?? null),
      mutationFn: (input: AcceptStaffInviteRequest) =>
        context.manager.withSessionRetry(
          () =>
            context.client.post<AcceptStaffInviteResponse>(
              "/v1/staff-invites/accept",
              input,
            ),
          { method: "POST" },
        ),
    }),
  );
}

export function listStaffMembersQueryOptions(
  options: ListStaffMembersOptions = {},
) {
  const { manager, client } = getContext(options);
  return queryOptions({
    queryKey: staffKeys.members(options.businessId ?? null, options),
    queryFn: ({ signal }) =>
      manager.withSessionRetry(
        () =>
          client.get<ListStaffMembersResponse>("/v1/staff-members", {
            query: { limit: options.limit, cursor: options.cursor },
            signal,
          }),
        { method: "GET" },
      ),
  });
}

export function useListStaffMembers(options: ListStaffMembersOptions = {}) {
  return useQuery({
    ...listStaffMembersQueryOptions(options),
    enabled: options.enabled ?? true,
  });
}

function useStaffStatusMutation(
  action: "deactivate" | "reactivate",
  options: StaffHookOptions,
) {
  const context = getContext(options);
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: staffKeys.status(options.businessId ?? null),
    mutationFn: (staffMemberId: string) =>
      context.client.post<StaffMember>(
        `/v1/staff-members/${staffMemberId}/${action}`,
      ),
    onSuccess: () => invalidateStaff(queryClient, options.businessId ?? null),
  });
}

export function useDeactivateStaffMember(options: StaffHookOptions = {}) {
  return useStaffStatusMutation("deactivate", options);
}

export function useReactivateStaffMember(options: StaffHookOptions = {}) {
  return useStaffStatusMutation("reactivate", options);
}

export function useChangeStaffRole(options: StaffHookOptions = {}) {
  const context = getContext(options);
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: staffKeys.role(options.businessId ?? null),
    mutationFn: ({
      staffMemberId,
      input,
    }: {
      staffMemberId: string;
      input: ChangeStaffRoleRequest;
    }) =>
      context.client.patch<StaffMember>(
        `/v1/staff-members/${staffMemberId}/role`,
        input,
      ),
    onSuccess: () => invalidateStaff(queryClient, options.businessId ?? null),
  });
}

export function useListProfileAvatars(options: StaffHookOptions = {}) {
  const { manager, client } = getContext(options);
  return useQuery({
    queryKey: staffKeys.avatars(options.businessId ?? null),
    queryFn: () =>
      manager.withSessionRetry(
        () => client.get<ListProfileAvatarsResponse>("/v1/profile-avatars"),
        { method: "GET" },
      ),
    enabled: options.enabled ?? true,
  });
}

function useProfileQuery(
  subject: "owner" | "staff",
  options: StaffHookOptions,
) {
  const { manager, client } = getContext(options);
  return useQuery({
    queryKey: staffKeys.profile(options.businessId ?? null, subject),
    queryFn: () =>
      manager.withSessionRetry(
        () => client.get<Profile>(`/v1/${subject}/profile`),
        { method: "GET" },
      ),
    enabled: options.enabled ?? true,
  });
}

export function useGetOwnerProfile(options: StaffHookOptions = {}) {
  return useProfileQuery("owner", options);
}

export function useGetStaffProfile(options: StaffHookOptions = {}) {
  return useProfileQuery("staff", options);
}

function useUpdateProfile(
  subject: "owner" | "staff",
  options: StaffHookOptions,
) {
  const context = getContext(options);
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: staffKeys.profile(options.businessId ?? null, subject),
    mutationFn: (input: UpdateProfileNameRequest) =>
      context.client.patch<Profile>(`/v1/${subject}/profile`, input),
    onSuccess: () => invalidateStaff(queryClient, options.businessId ?? null),
  });
}

export function useUpdateOwnerProfile(options: StaffHookOptions = {}) {
  return useUpdateProfile("owner", options);
}

export function useUpdateStaffProfile(options: StaffHookOptions = {}) {
  return useUpdateProfile("staff", options);
}

function useSelectAvatar(
  subject: "owner" | "staff",
  options: StaffHookOptions,
) {
  const context = getContext(options);
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: staffKeys.profile(options.businessId ?? null, subject),
    mutationFn: (input: SelectDefaultAvatarRequest) =>
      context.client.put<Profile>(
        `/v1/${subject}/profile/avatar/default`,
        input,
      ),
    onSuccess: () => invalidateStaff(queryClient, options.businessId ?? null),
  });
}

export function useSelectOwnerAvatar(options: StaffHookOptions = {}) {
  return useSelectAvatar("owner", options);
}

export function useSelectStaffAvatar(options: StaffHookOptions = {}) {
  return useSelectAvatar("staff", options);
}

function useUploadAvatar(
  subject: "owner" | "staff",
  options: StaffHookOptions,
) {
  const context = getContext(options);
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: staffKeys.profile(options.businessId ?? null, subject),
    mutationFn: (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      return context.client.put<Profile>(
        `/v1/${subject}/profile/avatar`,
        formData,
      );
    },
    onSuccess: () => invalidateStaff(queryClient, options.businessId ?? null),
  });
}

export function useUploadOwnerAvatar(options: StaffHookOptions = {}) {
  return useUploadAvatar("owner", options);
}

export function useUploadStaffAvatar(options: StaffHookOptions = {}) {
  return useUploadAvatar("staff", options);
}

function useDeleteAvatar(
  subject: "owner" | "staff",
  options: StaffHookOptions,
) {
  const context = getContext(options);
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: staffKeys.profile(options.businessId ?? null, subject),
    mutationFn: () =>
      context.client.delete<void>(`/v1/${subject}/profile/avatar`),
    onSuccess: () => invalidateStaff(queryClient, options.businessId ?? null),
  });
}

export function useDeleteOwnerAvatar(options: StaffHookOptions = {}) {
  return useDeleteAvatar("owner", options);
}

export function useDeleteStaffAvatar(options: StaffHookOptions = {}) {
  return useDeleteAvatar("staff", options);
}

export function useGetOwnerStaffProfile(
  userId: string | null,
  options: StaffHookOptions = {},
) {
  const { manager, client } = getContext(options);
  return useQuery({
    queryKey: staffKeys.memberProfile(options.businessId ?? null, userId ?? ""),
    queryFn: () =>
      manager.withSessionRetry(
        () => client.get<Profile>(`/v1/owner/staff-profiles/${userId}`),
        { method: "GET" },
      ),
    enabled: (options.enabled ?? true) && Boolean(userId),
  });
}

export function useGenerateProfileImage(options: StaffHookOptions = {}) {
  const context = getContext(options);
  return useMutation(
    mutationOptions({
      mutationKey: staffKeys.imageGeneration(options.businessId ?? null),
      mutationFn: (input: GenerateProfileImageRequest) =>
        context.client.post<ProfileImagePreview>(
          "/v1/profile/image-generations",
          input,
        ),
    }),
  );
}

export function useConfirmProfileImage(options: StaffHookOptions = {}) {
  const context = getContext(options);
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: staffKeys.imageGeneration(options.businessId ?? null),
    mutationFn: (input: ConfirmProfileImagePreviewRequest) =>
      context.client.post<Profile>("/v1/profile/avatar/from-preview", input),
    onSuccess: () => invalidateStaff(queryClient, options.businessId ?? null),
  });
}
