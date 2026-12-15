/*
 * Client-side mirror of the backend public HTTP contract (Web PLAN 3.1).
 *
 * Source and fallback: the backend has no static OpenAPI JSON file in its
 * repository. NestJS Swagger generates the document at runtime outside
 * production (`SwaggerModule.setup("docs", ...)` with title "POS SaaS API"
 * and version "1.0"), so there was no checked-in schema to generate from in
 * this item. Generating with `openapi-typescript` needs that package
 * installed, which is listed as "needs approval" for this item and was not
 * installed. Until then these types are hand-written from the backend
 * contract DTOs (`libs/contracts`) and gateway controllers that carry the
 * Swagger decorators, checked read-only on 2026-12-15. When the generator
 * is approved, regenerate the full schema from the served
 * `GET /docs-json` document and replace this fallback.
 *
 * Money is integer kurus everywhere here and the currency always comes from
 * the API (`TRY` today); formatting happens only at display time. Backend
 * messages are raw English server text: UI code must branch on the stable
 * error `code` and show a translated message, never this text.
 *
 * Web PLAN Phase 11 features are intentionally absent because the backend
 * does not define them yet: barcode lookup/products (Backend PLAN 12.1-12.3
 * unchecked), receipt documents (Backend PLAN 13.0-13.5 unchecked), and
 * split payments / payment records / method reports (Backend PLAN
 * 10.4-10.6 unchecked). No types were invented for them. Bill discounts are
 * included only because the backend already defines them in its bill DTO
 * and gateway routes; the bill DTO itself notes that payment records arrive
 * with Backend PLAN 10.4.
 */

/** Role inside the active business. The active membership decides. */
export type Role = "OWNER" | "CASHIER" | "WAITER";

/** Roles an owner can hand out; OWNER is never delegated by invite. */
export type StaffRole = "CASHIER" | "WAITER";

export type BusinessStatus =
  "PENDING_PAYMENT" | "ACTIVE" | "PAST_DUE" | "CANCELLED" | "EXPIRED";

export type BusinessAccessLevel = "FULL" | "READ_ONLY" | "NONE";

export type BillingInterval = "MONTHLY" | "YEARLY";

export type BillingCurrency = "TRY";

export type CatalogCurrency = "TRY";

/**
 * Stable backend error codes (backend `API_ERROR_STATUS`). The client
 * branches on these codes; unknown future codes arrive as their raw string
 * and must be handled by the generic fallback path in the client.
 */
export type ApiErrorCode =
  | "VALIDATION_FAILED"
  | "IDEMPOTENCY_KEY_REUSED"
  | "OCCURRED_AT_OUT_OF_WINDOW"
  | "AUTHENTICATION_REQUIRED"
  | "FORBIDDEN"
  | "ACCESS_READ_ONLY"
  | "NOT_FOUND"
  | "REGISTRATION_REJECTED"
  | "CONFLICT"
  | "VERSION_CONFLICT"
  | "TABLE_OCCUPIED"
  | "TABLE_INACTIVE"
  | "BILL_NOT_OPEN"
  | "PRODUCT_INACTIVE"
  | "DISCOUNT_LIMIT_EXCEEDED"
  | "DISCOUNT_NOT_ALLOWED"
  | "INVALID_CREDENTIALS"
  | "INVALID_PASSWORD_RESET"
  | "INVALID_REFRESH_TOKEN"
  | "INVALID_SESSION"
  | "INVALID_INVITE"
  | "EMPTY_IMAGE_FILE"
  | "INVALID_IMAGE_FILE"
  | "IMAGE_TOO_LARGE"
  | "UNSUPPORTED_IMAGE_TYPE"
  | "RATE_LIMITED"
  | "IMAGE_GENERATION_LIMIT_EXCEEDED"
  | "INTERNAL_ERROR"
  | "FEATURE_DISABLED"
  | "SERVICE_UNAVAILABLE";

/** One field validation problem inside a `VALIDATION_FAILED` response. */
export interface ApiValidationDetail {
  field: string;
  code: string;
  message: string;
}

/**
 * The `error` object of the backend error envelope. `details` stays
 * `unknown` because its shape depends on `code`: validation answers carry
 * `ApiValidationDetail[]`, and `VERSION_CONFLICT` carries the current bill
 * under `details.bill` (typed by callers that need it).
 */
export interface ApiErrorBody {
  code: ApiErrorCode | (string & {});
  message: string;
  details?: unknown;
  requestId?: string;
}

/** Every backend error response: `{ "error": { code, message, ... } }`. */
export interface ApiErrorEnvelope {
  error: ApiErrorBody;
}

/**
 * Cursor pagination metadata shared by every list endpoint. Pass
 * `nextCursor` back as the `cursor` query parameter for the next page.
 */
export interface ListMeta {
  nextCursor: string | null;
  hasMore: boolean;
}

export interface ListResponse<T> {
  data: T[];
  meta: ListMeta;
}

export interface CursorPaginationParams {
  limit?: number;
  cursor?: string;
}

/* ------------------------------------------------------------------ */
/* Auth and account                                                    */
/* ------------------------------------------------------------------ */

export interface RegisterRequest {
  name: string;
  email: string;
  password: string;
}

export interface RegisteredUser {
  id: string;
  name: string;
  email: string;
}

export interface RegisterResponse {
  user: RegisteredUser;
}

export interface LoginRequest {
  email: string;
  password: string;
  deviceLabel?: string;
}

/** One business the signed-in account can act for. */
export interface AuthBusiness {
  businessId: string;
  businessName: string;
  role: Role;
  status: BusinessStatus;
}

/** Returned after login and after every refresh rotation. */
export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  sessionId: string;
  expiresIn: number;
  activeBusinessId: string | null;
  businesses: AuthBusiness[];
}

export interface RefreshRequest {
  refreshToken: string;
}

export interface LogoutRequest {
  refreshToken: string;
}

export interface LogoutResponse {
  success: boolean;
}

export interface SwitchBusinessRequest {
  businessId: string;
}

/** `GET /v1/auth/me`: identity plus the active business, if any. */
export interface MeResponse {
  userId: string;
  userName: string;
  userEmail: string;
  userRole: Role | null;
  businessId: string | null;
  businessName: string | null;
  businessStatus: BusinessStatus | null;
  accessEndsAt: string | null;
  activeSessionId: string;
  avatarUrl: string | null;
  defaultAvatarId: string | null;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface ForgotPasswordRequest {
  email: string;
}

export interface ForgotPasswordResponse {
  message: string;
}

export interface ResetPasswordRequest {
  email: string;
  code: string;
  newPassword: string;
}

export interface ResetPasswordResponse {
  success: boolean;
}

/* ------------------------------------------------------------------ */
/* Businesses                                                          */
/* ------------------------------------------------------------------ */

export interface CreateBusinessRequest {
  name: string;
}

export interface UpdateBusinessRequest {
  name: string;
}

/** Owned-business detail returned by `GET`/`PATCH /v1/businesses/{id}`. */
export interface OwnedBusiness {
  businessId: string;
  businessName: string;
  role: Extract<Role, "OWNER">;
  status: BusinessStatus;
  accessLevel: BusinessAccessLevel;
  accessEndsAt: string | null;
  closed: boolean;
}

/* ------------------------------------------------------------------ */
/* Subscription plans and checkout                                     */
/* ------------------------------------------------------------------ */

export interface Plan {
  code: string;
  name: string;
  description: string;
  interval: BillingInterval;
  priceKurus: number;
  currency: BillingCurrency;
}

export type PlanListResponse = ListResponse<Plan>;

export interface SubscriptionBillingAddress {
  address: string;
  contactName: string;
  city: string;
  country: string;
  zipCode?: string;
}

export interface StartSubscriptionRequest {
  businessId?: string;
  planCode: string;
  renewal?: boolean;
  name: string;
  surname: string;
  email: string;
  gsmNumber: string;
  identityNumber: string;
  billingAddress: SubscriptionBillingAddress;
}

export interface CheckoutSession {
  id: string;
  planCode: string;
  token: string;
  checkoutFormContent: string;
  tokenExpiresAt: string;
}

export interface CancelSubscriptionRequest {
  businessId?: string;
}

export interface CancelSubscriptionResult {
  cancelled: true;
}

/* ------------------------------------------------------------------ */
/* Catalog                                                             */
/* ------------------------------------------------------------------ */

export interface Category {
  id: string;
  name: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCategoryRequest {
  name: string;
}

export interface UpdateCategoryRequest {
  name?: string;
  isActive?: boolean;
}

export interface Product {
  id: string;
  categoryId: string | null;
  name: string;
  unitPriceKurus: number;
  vatRatePercent: number;
  currency: CatalogCurrency;
  isActive: boolean;
  imageUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateProductRequest {
  name: string;
  unitPriceKurus: number;
  vatRatePercent?: number;
  currency?: CatalogCurrency;
  categoryId?: string;
}

export interface UpdateProductRequest {
  name?: string;
  unitPriceKurus?: number;
  vatRatePercent?: number;
  currency?: CatalogCurrency;
  categoryId?: string | null;
  isActive?: boolean;
}

/* ------------------------------------------------------------------ */
/* Tables and bills                                                    */
/* ------------------------------------------------------------------ */

export interface Table {
  id: string;
  name: string;
  seats: number | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTableRequest {
  name: string;
  seats?: number;
}

export interface UpdateTableRequest {
  name?: string;
  seats?: number | null;
  isActive?: boolean;
}

export type BillStatus = "OPEN" | "CLOSED" | "CANCELLED";

/** Legacy single payment method on close until payment records exist. */
export type PaymentMethod = "CASH" | "CARD";

export interface BillItem {
  id: string;
  productId: string | null;
  productName: string;
  unitPriceKurus: number;
  vatRatePercent: number;
  quantity: number;
  note: string | null;
  lineTotalKurus: number;
}

export type DiscountKind = "PERCENT" | "FIXED";

export interface BillDiscount {
  id: string;
  billItemId: string | null;
  kind: DiscountKind;
  percentBasisPoints: number | null;
  fixedAmountKurus: number | null;
  appliedAmountKurus: number;
  reason: string;
  createdByUserId: string;
  createdAt: string;
}

export interface VatBreakdownLine {
  vatRatePercent: number;
  grossKurus: number;
  vatKurus: number;
  netKurus: number;
}

export interface Bill {
  id: string;
  tableId: string;
  status: BillStatus;
  paymentMethod: PaymentMethod | null;
  currency: string;
  version: number;
  items: BillItem[];
  subtotalKurus: number;
  discounts: BillDiscount[];
  discountTotalKurus: number;
  remainingTotalKurus: number;
  totalKurus: number;
  vatBreakdown?: VatBreakdownLine[];
  openedAt: string;
  closedAt: string | null;
  openedOccurredAt: string | null;
  closedOccurredAt: string | null;
  cancellationReason: string | null;
  cancelledByUserId: string | null;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OpenBillRequest {
  tableId: string;
  occurredAt?: string;
}

export interface AddBillItemRequest {
  productId: string;
  quantity: number;
  note?: string | null;
}

export interface CloseBillRequest {
  paymentMethod: PaymentMethod;
  occurredAt?: string;
}

export interface MoveBillRequest {
  tableId: string;
}

export interface MoveBillResponse {
  bill: Bill;
  previousTableId: string;
}

export interface CancelBillRequest {
  reason: string;
}

/**
 * Exactly one of `percentBasisPoints` or `amountKurus` must be set; the
 * backend rejects a body with both or neither. Amounts are recomputed on
 * the server, so no client-sent totals exist here.
 */
export interface ApplyBillDiscountRequest {
  billItemId?: string;
  percentBasisPoints?: number;
  amountKurus?: number;
  reason: string;
}

/* ------------------------------------------------------------------ */
/* Reports, profile and staff                                          */
/* ------------------------------------------------------------------ */

export interface DailyProductSales {
  productId: string | null;
  productName: string;
  quantity: number;
  totalKurus: number;
}

export interface DailyReport {
  date: string;
  currency: string;
  totalKurus: number;
  billCount: number;
  products: DailyProductSales[];
}

export interface Profile {
  name: string;
  email: string;
  avatarUrl: string | null;
  defaultAvatarId: string | null;
}

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
}

export interface CreateStaffInviteRequest {
  role: StaffRole;
}

export interface StaffInvite {
  id: string;
  code: string;
  role: StaffRole;
  expiresAt: string;
}

export interface RedeemStaffInviteRequest {
  code: string;
  name: string;
  email: string;
  password: string;
}

export interface ChangeStaffRoleRequest {
  role: StaffRole;
}
