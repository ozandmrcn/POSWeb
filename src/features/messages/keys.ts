/* Query keys for staff messages of the active business. */
export const messageKeys = {
  all: (businessId: string | null) =>
    ["business", businessId, "messages"] as const,
  recipients: (businessId: string | null) =>
    [...messageKeys.all(businessId), "recipients"] as const,
  sent: (businessId: string | null) =>
    [...messageKeys.all(businessId), "sent"] as const,
};
