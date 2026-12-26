/*
 * Tenant-aware query keys for staff and profile data (Web PLAN 3.1h).
 *
 * The active business is part of every key so a business switch cannot show
 * cached staff or profile data from the previous tenant.
 */

export interface StaffListParams {
  limit?: number;
  cursor?: string;
}

export const staffKeys = {
  all: (businessId: string | null) =>
    ["business", businessId, "staff"] as const,
  members: (businessId: string | null, params: StaffListParams = {}) =>
    [
      ...staffKeys.all(businessId),
      "members",
      params.cursor ?? null,
      params.limit ?? null,
    ] as const,
  profile: (businessId: string | null, subject: "owner" | "staff") =>
    [...staffKeys.all(businessId), "profile", subject] as const,
  avatars: (businessId: string | null) =>
    [...staffKeys.all(businessId), "profile-avatars"] as const,
  memberProfile: (businessId: string | null, userId: string) =>
    [...staffKeys.all(businessId), "member-profile", userId] as const,
  imageGeneration: (businessId: string | null) =>
    [...staffKeys.all(businessId), "image-generation"] as const,
  invite: (businessId: string | null) =>
    [...staffKeys.all(businessId), "invite"] as const,
  invitePreview: (businessId: string | null) =>
    [...staffKeys.all(businessId), "invite-preview"] as const,
  inviteAccept: (businessId: string | null) =>
    [...staffKeys.all(businessId), "invite-accept"] as const,
  pendingInvites: (businessId: string | null, params: StaffListParams = {}) =>
    [
      ...staffKeys.all(businessId),
      "pending-invites",
      params.cursor ?? null,
      params.limit ?? null,
    ] as const,
  revokeInvite: (businessId: string | null) =>
    [...staffKeys.all(businessId), "revoke-invite"] as const,
  phones: (businessId: string | null) =>
    [...staffKeys.all(businessId), "phones"] as const,
  ownPhone: (businessId: string | null) =>
    [...staffKeys.all(businessId), "own-phone"] as const,
  role: (businessId: string | null) =>
    [...staffKeys.all(businessId), "role"] as const,
  roles: (businessId: string | null) =>
    [...staffKeys.all(businessId), "roles"] as const,
  status: (businessId: string | null) =>
    [...staffKeys.all(businessId), "status"] as const,
};
