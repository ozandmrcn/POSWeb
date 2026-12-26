/* Query keys for the order settings of the active business. */
export const orderSettingsKeys = {
  all: (businessId: string | null) =>
    ["business", businessId, "order-settings"] as const,
};
