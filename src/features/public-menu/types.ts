/*
 * The public menu as guests receive it (backend Phases 38 and 40). The same
 * shape feeds the printed-QR page, the readable address and the preview.
 */
export const ALLERGENS = [
  "GLUTEN",
  "CRUSTACEANS",
  "EGGS",
  "FISH",
  "PEANUTS",
  "SOY",
  "MILK",
  "NUTS",
  "CELERY",
  "MUSTARD",
  "SESAME",
  "SULPHITES",
  "LUPIN",
  "MOLLUSCS",
] as const;
export type Allergen = (typeof ALLERGENS)[number];

export const BADGES = ["NEW", "POPULAR", "VEGETARIAN"] as const;
export type Badge = (typeof BADGES)[number];

export const PRODUCT_TEXT_MAX = 500;

/** Optional product details, edited with the product and shown to guests. */
export interface ProductDetails {
  description: string | null;
  ingredients: string | null;
  allergens: Allergen[];
  badges: Badge[];
}

export type MenuLayout = "list" | "grid" | "cards";

export interface MenuStyle {
  template: string;
  accent: string;
  background: string;
  layout: MenuLayout;
  itemDetails: boolean;
}

export interface PublicDesign extends MenuStyle {
  accentColor: string;
  backgroundColor: string;
  logoUrl: string | null;
  coverUrl: string | null;
}

export interface PublicMenuItem extends Partial<ProductDetails> {
  id: string;
  categoryId: string | null;
  categoryName: string | null;
  name: string;
  unitPriceKurus: number;
  vatRatePercent: number;
  currency: string;
  imageUrl: string | null;
  featured?: boolean;
  soldOut?: boolean;
}

export interface PublicBusiness {
  slug: string;
  name: string;
  city: string | null;
  district: string | null;
  address: string | null;
  phone: string | null;
}

export interface PublicMenu {
  id: string;
  name: string;
  categories: { id: string; name: string }[];
  items: PublicMenuItem[];
  design?: PublicDesign;
  slug?: string;
  business?: PublicBusiness | null;
  indexable?: boolean;
}

export interface DirectoryMenu {
  businessSlug: string;
  menuSlug: string;
  businessName: string;
  menuName: string;
  city: string | null;
  district: string | null;
}
