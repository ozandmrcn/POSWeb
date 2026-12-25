/*
 * Tenant-aware query keys for share codes (Web PLAN 27.1).
 *
 * Export/preview/import are mutations, so there is no list key; the cache is
 * invalidated on successful import by the target feature's key (tables, areas,
 * categories, products) rather than by a share-code list.
 */
export interface ShareCodeMutationParams {
  kind: "tables" | "areas" | "categories" | "products";
}

export const shareCodeKeys = {
  all: (businessId: string | null) =>
    ["business", businessId, "share-codes"] as const,
  export: (businessId: string | null) =>
    [...shareCodeKeys.all(businessId), "export"] as const,
  preview: (businessId: string | null) =>
    [...shareCodeKeys.all(businessId), "preview"] as const,
  import: (businessId: string | null) =>
    [...shareCodeKeys.all(businessId), "import"] as const,
};
