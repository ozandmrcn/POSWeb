/*
 * Query key factory for menu (categories, products, images) (Web PLAN 3.1d, decision D7).
 *
 * Every key starts with the business slot so tenant-scoped invalidation and
 * cache resets can match by prefix. Category and product list endpoints
 * use cursor pagination; their list keys carry every query parameter
 * (cursor, limit and filters) normalized with a `null` default, so two
 * different pages or filters can never collide in the cache. Detail keys
 * carry both the slot and the loaded id. Mutation keys carry only the
 * slot plus the action: the entity id arrives with the mutation
 * variables, not when the hook is created, so it has no place in the key.
 */

/** Query parameters of `GET /v1/categories` (OpenAPI snapshot). */
export interface CategoryListParams {
  limit?: number;
  cursor?: string;
  isActive?: boolean;
}

/** Query parameters of `GET /v1/products` (OpenAPI snapshot). */
export interface ProductListParams {
  limit?: number;
  cursor?: string;
  isActive?: boolean;
  categoryId?: string;
}

export const menuKeys = {
  all: (businessId: string | null) => ["business", businessId, "menu"] as const,
  categories: {
    all: (businessId: string | null) =>
      [...menuKeys.all(businessId), "categories"] as const,
    list: (businessId: string | null, params: CategoryListParams = {}) =>
      [
        ...menuKeys.categories.all(businessId),
        "list",
        params.cursor ?? null,
        params.limit ?? null,
        params.isActive ?? null,
      ] as const,
    detail: (businessId: string | null, categoryId: string) =>
      [...menuKeys.categories.all(businessId), "detail", categoryId] as const,
    create: (businessId: string | null) =>
      [...menuKeys.categories.all(businessId), "create"] as const,
    update: (businessId: string | null) =>
      [...menuKeys.categories.all(businessId), "update"] as const,
    delete: (businessId: string | null) =>
      [...menuKeys.categories.all(businessId), "delete"] as const,
  },
  products: {
    all: (businessId: string | null) =>
      [...menuKeys.all(businessId), "products"] as const,
    list: (businessId: string | null, params: ProductListParams = {}) =>
      [
        ...menuKeys.products.all(businessId),
        "list",
        params.cursor ?? null,
        params.limit ?? null,
        params.isActive ?? null,
        params.categoryId ?? null,
      ] as const,
    detail: (businessId: string | null, productId: string) =>
      [...menuKeys.products.all(businessId), "detail", productId] as const,
    create: (businessId: string | null) =>
      [...menuKeys.products.all(businessId), "create"] as const,
    update: (businessId: string | null) =>
      [...menuKeys.products.all(businessId), "update"] as const,
    delete: (businessId: string | null) =>
      [...menuKeys.products.all(businessId), "delete"] as const,
    barcodes: {
      attach: (businessId: string | null) =>
        [...menuKeys.products.all(businessId), "barcodes", "attach"] as const,
      detach: (businessId: string | null) =>
        [...menuKeys.products.all(businessId), "barcodes", "detach"] as const,
      lookup: (businessId: string | null, code: string) =>
        [
          ...menuKeys.products.all(businessId),
          "barcodes",
          "lookup",
          code,
        ] as const,
    },
    image: {
      upload: (businessId: string | null) =>
        [...menuKeys.products.all(businessId), "image", "upload"] as const,
      setDefault: (businessId: string | null) =>
        [...menuKeys.products.all(businessId), "image", "setDefault"] as const,
      confirmPreview: (businessId: string | null) =>
        [
          ...menuKeys.products.all(businessId),
          "image",
          "confirmPreview",
        ] as const,
      delete: (businessId: string | null) =>
        [...menuKeys.products.all(businessId), "image", "delete"] as const,
    },
  },
  defaultImages: {
    all: (businessId: string | null) =>
      [...menuKeys.all(businessId), "defaultImages"] as const,
    list: (businessId: string | null, query?: string) =>
      [
        ...menuKeys.defaultImages.all(businessId),
        "list",
        query ?? null,
      ] as const,
  },
  imageGeneration: {
    all: (businessId: string | null) =>
      [...menuKeys.all(businessId), "imageGeneration"] as const,
    generate: (businessId: string | null) =>
      [...menuKeys.imageGeneration.all(businessId), "generate"] as const,
  },
};
