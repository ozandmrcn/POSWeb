# Backend parity matrix

This matrix is the feature-level audit required by Web PLAN 13.0. It is checked
against the backend README, PLAN, `docs/openapi.json` and the current web source
at backend commit `4b01dcb`. The method-level transport inventory remains in
[`API-ENDPOINT-COVERAGE.md`](./API-ENDPOINT-COVERAGE.md), which reports 102 of
114 OpenAPI methods referenced by the web client.

Status meanings:

- **Complete**: the web surface, hook/transport, translated states and automated
  coverage are present for the currently documented scope.
- **Partial**: the API transport exists, but the planned user flow or required
  state is incomplete.
- **Gap**: the backend feature is documented but the web surface or transport is
  missing.
- **Blocked**: the UI can be built and mocked, but live use depends on a backend
  provider or hardware contract.

| Backend feature                           | Hook / transport                                                                                               | Screen or surface                                    | Roles / access                                             | Error states                                               | en + tr | Unit                             | E2E                            | Status / next web item                                                                             |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------------- | ---------------------------------------------------------- | ------- | -------------------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------- |
| User authentication and session refresh   | `src/features/auth/hooks/*`, `src/lib/session/*`, `/src/app/api/auth/*`                                        | Login, register, reset and signed-in guard           | User roles from backend; signed out/restoring states       | Auth error map, session expiry                             | Yes     | Yes                              | `auth.spec.ts`                 | Complete for current contract                                                                      |
| Businesses and workspace switching        | `src/features/businesses/hooks/*`                                                                              | Business access panel and workspace chooser          | Owner/membership from token; no client tenant authority    | `403`, `404`, closed/access states                         | Yes     | Yes                              | `auth.spec.ts`                 | Complete for current contract                                                                      |
| SaaS subscription billing                 | `src/features/billing/hooks/*`                                                                                 | Subscription, checkout and payment return            | Owner billing actions; backend owns access                 | Checkout/cancel errors and return states                   | Yes     | Yes                              | `auth.spec.ts`                 | Complete for sandbox contract                                                                      |
| Staff members and invites                 | `src/features/staff/hooks/*`                                                                                   | Staff hub and invite redeem                          | Owner writes; member role visibility                       | Duplicate/inactive/member errors                           | Yes     | Yes                              | staff component tests          | Partial: full lifecycle E2E is not present                                                         |
| Tables                                    | `src/features/tables/hooks/*`                                                                                  | Tables live floor map                                | Role/access gates from backend                             | Conflict, read-only and not-found states                   | Yes     | Yes                              | `tables-sticky-pane.spec.ts`   | Complete for current contract                                                                      |
| Categories and products                   | `src/features/menu/hooks/use-*category.ts`, `use-*product.ts`                                                  | Menu catalog studio                                  | Owner/Cashier writes; Waiter read behavior                 | Read-only, duplicate, not-found and feature-disabled maps  | Yes     | Yes                              | `pos-viewport.spec.ts`         | Partial: the parity additions below remain                                                         |
| Product VAT, barcodes and stock fields    | `use-attach-product-barcode`, `use-detach-product-barcode`, `use-get-product-by-barcode`, `use-update-product` | Product editor and bill barcode entry                | Owner/Cashier writes                                       | Malformed/duplicate barcode and stock-disabled errors      | Yes     | Yes                              | `menu-page-content.test.tsx`   | Complete for current contract; dedicated E2E flow remains unverified                               |
| Bills core and item mutations             | `src/features/bills/hooks/*`                                                                                   | Bills transaction workspace                          | Role/access gates; bill version authority                  | `409 VERSION_CONFLICT`, read-only and item errors          | Yes     | Yes                              | `realtime-bills.spec.ts`       | Partial: counter/takeaway parity is pending                                                        |
| Counter and takeaway bill types           | `use-open-bill`, `use-list-bills`                                                                              | Bill creation/list/detail                            | Owner/Cashier/Waiter per backend response                  | Invalid type/table combinations                            | Yes     | Existing bill tests              | No dedicated flow              | **Gap — PLAN 13.2**                                                                                |
| Discounts                                 | `use-apply-bill-discount`, `use-remove-bill-discount`                                                          | Bill discount panel                                  | Owner/Cashier backend authority; Waiter hidden             | Cap, invalid basis, conflict and read-only errors          | Yes     | Hook, component and flow tests   | Apply/remove flow against mock | Complete — PLAN 13.3                                                                               |
| Split payments, cash settlement and voids | `use-record-bill-payment`, `use-void-bill-payment`, `use-close-bill`                                           | Bill payment workspace                               | Backend role matrix; no card data collected                | Payment exceeded, close, void and idempotency errors       | Yes     | Hook tests                       | No dedicated flow              | **Gap — PLAN 13.4**                                                                                |
| Closed/cancelled bill history and detail  | `use-list-bills`, `use-get-bill`                                                                               | Bills history and read-only detail                   | Owner/Cashier/Waiter read access from backend              | Cursor, fiscal-missing and not-found states                | Yes     | Existing bill tests              | No dedicated flow              | **Gap — PLAN 13.5**                                                                                |
| Receipts and reprints                     | `src/features/receipts/hooks/*`                                                                                | Receipt action/history surface                       | Owner/Cashier creation; explicit user print action         | Receipt conflict, idempotency and not-found states         | Yes     | Receipt hook tests               | No dedicated flow              | **Gap — PLAN 13.8**                                                                                |
| Fiscal result records                     | `use-record-fiscal-result`, `use-build-fiscal-document`                                                        | Closed-bill fiscal panel                             | Backend role/access matrix                                 | `503 FEATURE_DISABLED`, failed result and idempotency      | Yes     | Receipt hook tests               | No dedicated flow              | **Complete against current contract — PLAN 13.9**                                                  |
| E-Document invoice queue                  | `src/features/invoices/hooks/*`                                                                                | Closed-bill invoice request/status panel             | Backend access; buyer data never persisted in client state | `409`, `503 FEATURE_DISABLED`, queued/failed states        | Yes     | Invoice hook tests               | `invoice-flow.spec.ts`         | **Complete against mock — PLAN 13.10**                                                             |
| Stock low list and movement ledger        | `src/features/stock/hooks/*`                                                                                   | Stock watch and ledger                               | Owner/Cashier adjustments; reads by backend access         | `422 STOCK_TRACKING_DISABLED`, read-only and cursor states | Yes     | Stock hook and component tests   | No dedicated flow              | Complete for current contract; dedicated E2E flow remains unverified                               |
| Named QR menu management                  | `src/features/qr-menus/hooks/*`                                                                                | QR menu manager                                      | Owner writes; Cashier reads                                | Storage disabled, not-found, conflict and read-only states | Yes     | QR hook tests                    | `qr-menu-management.spec.ts`   | **Complete against mock — PLAN 13.11**                                                             |
| Public live QR menu                       | `use-get-public-qr-menu`                                                                                       | `/[locale]/qr-menu/[qrMenuId]` public route          | No session restore; no tenant/internal ids                 | `404`, `429`, `304` and image placeholder states           | Yes     | QR hook tests                    | `public-qr-menu.spec.ts`       | **Complete against mock — PLAN 13.12**                                                             |
| Daily and range reports                   | `use-get-daily-report`, `use-get-range-report`                                                                 | Reports intelligence workspace                       | Read access from backend                                   | Range validation, timezone and empty states                | Yes     | Report tests                     | `reports.spec.ts`              | **Complete against mock — PLAN 13.13**; per-business timezone field remains a backend contract gap |
| Health and realtime status                | `use-health-check`, `use-bill-realtime`, `realtime-status`                                                     | Dashboard system monitor and settings service status | No business authority inferred from connectivity           | Offline, socket reconnect and server error states          | Yes     | Health/status and realtime tests | `system-status.spec.ts`        | **Complete against mock — PLAN 13.14**                                                             |
| Admin lifecycle and subscriptions         | `src/features/admin/hooks/*`, `/src/app/api/admin/*`                                                           | Protected admin panel                                | Separate admin session/token                               | Admin auth and mutation errors                             | Yes     | Admin tests                      | Admin specs                    | Complete for current API surface                                                                   |

## Confirmed method-level gaps

The OpenAPI coverage report identifies 12 methods without a current web call.
They are transport-level gaps, not all feature-level gaps: some belong to
planned screens above and some are provider or lifecycle operations that should
remain out of the browser. They must be revisited when the corresponding PLAN
item is implemented:

- barcode/product image/library operations not yet connected to every planned
  editor state;
- receipt/fiscal/invoice completion endpoints whose hooks exist but whose
  screens are not complete;
- the public QR menu route and its locale-preserving redirect;
- health and any remaining provider-only operation that should not be exposed
  as a browser mutation.

The source of truth for exact paths and operation names is the generated method
table in `API-ENDPOINT-COVERAGE.md`; this matrix intentionally avoids copying
all 114 rows and instead records the user-facing parity decision.

## Audit conclusion

The backend snapshot is current at `4b01dcb`; no OpenAPI refresh or generated
type change was needed for PLAN 13.0. Phase 13 is a confirmed web parity gap,
not a backend contract drift. The next implementation item is PLAN 13.2 after
the owner-approved Phase 13 sequence, with the missing states and tests listed
above.
