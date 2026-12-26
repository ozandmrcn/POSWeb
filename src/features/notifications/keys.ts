/* Query keys for the signed-in person's notifications of one business. */
export const notificationKeys = {
  all: (businessId: string | null) =>
    ["business", businessId, "notifications"] as const,
  list: (businessId: string | null) =>
    [...notificationKeys.all(businessId), "list"] as const,
};
