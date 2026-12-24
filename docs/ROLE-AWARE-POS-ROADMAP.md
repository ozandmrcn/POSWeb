# Role-Aware POS Workspaces and Business Settings

This document turns the current backend contract and the existing POS operating-system design into
the next web-client plan. It is a proposal, not a backend contract. The owner must approve the
settings model before the web client adds persistent business settings.

## Current finding

The backend already supports three business roles: `OWNER`, `CASHIER`, and `WAITER`. Staff do not
have a separate login endpoint. Owners and staff use the same `POST /v1/auth/login` request with
`email` and `password`; the backend chooses the active membership and puts the verified business id
and role in the access token. `GET /v1/auth/me` is the authoritative post-login context.

The staff endpoints have different jobs:

- `POST /v1/staff-invites` lets an active owner invite a `CASHIER` or `WAITER`.
- `POST /v1/staff-invites/redeem` creates the invited staff account from a code, email, password and
  name. The invitee then signs in through the normal user login.
- `GET /v1/staff-members` and the deactivate/reactivate/role routes are owner-only staff management.
- `GET/PATCH /v1/staff/profile` and the staff avatar routes are self-service profile routes for
  active cashiers and waiters.

This means the frontend must not send a client-selected role to the backend and must not treat a
login-screen choice as authorization. A proposed “I own this business” or “I work at a business”
choice is only a UX intent. The backend role returned by `me` wins.

## Evidence from the two repositories

The review was read-only. The backend checkout was clean at commit `4b01dcb` on
`overnight/phases-10-13`; the web checkout was clean at commit `13b06e0` on `overnight/web`.
The checked-in Postman collection contains 115 requests, including the interactive `/docs` request.
The web OpenAPI snapshot contains 91 paths and 114 HTTP operations and was generated on 2026-12-17
from backend commit `11a7401`. The backend has advanced since that snapshot, including the current
bill-payment-credit close behavior, so the snapshot and generated client types must be refreshed
from a running current backend before the next API implementation item.

The web client already has the following relevant pieces:

- The login form sends only email and password and currently navigates to the generic session center.
- `PosRouteGuard` reads `/v1/auth/me`, but `/staff` and `/subscription` are explicitly restricted to
  `OWNER` and staff have no role-specific home route.
- The owner staff-management workspace and invite redemption flow exist.
- Staff and owner profile hooks already target their separate backend routes.
- The dashboard launcher includes Tables, Bills, Menu, Analytics, Staff, Profile and Subscription.
- The bottom OS dock is intentionally stable and currently contains Dashboard, Tables, Bills, Menu,
  Analytics and Profile.
- Hooks exist for receipts, invoices, stock and QR menus, but QR menus and stock do not yet have
  dedicated dashboard application surfaces. Invoice hooks are intended to live with the bill flow.
- There is no backend business-settings endpoint for app visibility or receipt policy. A local-only
  toggle must not be presented as a saved business rule.

## Proposed login and routing model

### One login flow, two clear intents

Add a shared translated intent selector to both the login and registration surfaces (D19):

1. **Corporate**: “I own or manage a cafe and want to set up or manage my business.”
2. **Employee**: “I work at a cafe and want to join with an invite or open my shift.”

Both options call the exact same `/api/auth/login` or `/v1/auth/register` endpoints without sending
the choice in the request body. The last choice is remembered on the device as a plain UI preference
(never a role, tenant id, or token) so it survives a reload before the first business exists.

After login (or registration auto-login), the client filters the returned `businesses` list by the
selected group (`corporate` -> `OWNER`, `employee` -> `CASHIER` / `WAITER`):

- Exactly **one** matching membership: open `/dashboard` for that business, calling
  `POST /v1/auth/switch-business` first when another business is currently active. If switching fails
  (for example `403 OUTSIDE_WORKING_HOURS`), open the workspace chooser `/signed-in`.
- **Several** matching memberships: open `/signed-in` showing that group first, with a visible switch
  to the other group and its count.
- **No** matching memberships: open `/signed-in`. For `corporate`, show “Create your business” first;
  for `employee`, show invite code entry and QR scanning first with “Open my own business” as the
  secondary action.

A visitor with a pending invite is never asked for the choice: invite pages always continue as
employee. Selecting the wrong group never blocks sign-in, never hides the other group, and never
grants or removes permissions — role and access always come from the backend membership.

### Separate staff workspace from owner staff management

Keep `/staff` as the owner-only People Hub for inviting, listing, deactivating, reactivating and
changing staff roles. Add a separate role-aware staff workspace route, proposed as `/staff-workspace`,
for `CASHIER` and `WAITER` accounts. This avoids making `/staff` mean two incompatible products.

The staff workspace should be a first-party POS tool with:

- a compact “today at work” header using only server data that exists;
- high-frequency links to Tables, Bills and Menu;
- role-specific actions selected from backend permissions;
- live bill/table changes reconciled through the existing realtime query invalidation;
- the staff profile entry using `/v1/staff/profile` and its avatar routes;
- honest loading, empty, read-only, no-access, feature-disabled and error states.

Do not invent shift start/end, assigned tables, sales totals or attendance data. Those need backend
contracts first. A future shift feature can be added when the backend exposes a business-day or staff
shift resource.

## Dashboard application map

The dashboard remains the OS launcher, but the available applications become role-aware.

| Application  | Primary role                                  | Backend contract used                                       | Placement                                           |
| ------------ | --------------------------------------------- | ----------------------------------------------------------- | --------------------------------------------------- |
| Tables       | Owner, cashier, waiter                        | `/v1/tables`, bill open/move/read routes                    | Core app and dock                                   |
| Bills        | Owner, cashier, waiter with role limits       | `/v1/bills`, items, discounts, payments, close/cancel/send  | Core app and dock                                   |
| Menu         | Owner, cashier, waiter read/order use         | categories, products, barcode and image routes              | Core app and dock                                   |
| Analytics    | Owner, cashier                                | `/v1/reports/daily`, `/v1/reports/range`                    | Launcher; role-filtered                             |
| Staff        | Owner                                         | staff invites, members, role/status routes                  | Owner launcher only                                 |
| My work      | Cashier, waiter                               | `/v1/auth/me`, staff profile, tables/bills/realtime         | Staff launcher; proposed route                      |
| Profile      | Every active user                             | owner or staff profile route family                         | Core app and dock                                   |
| Subscription | Owner                                         | billing plans, checkout, cancel, business access state      | Owner launcher                                      |
| Stock        | Owner, cashier                                | product stock fields, stock adjustments, low/movement reads | Optional launcher app                               |
| QR Menus     | Owner, cashier for reads                      | QR menu CRUD/read/QR and public menu read                   | Optional launcher app                               |
| Receipts     | Owner, cashier; waiter may view where allowed | receipt snapshot, read, reprint and fiscal result routes    | Bill detail first; launcher later if needed         |
| Invoices     | Owner, cashier                                | invoice queue/create/list/read/retry                        | Bill detail, not a separate top-level app initially |
| Settings     | Owner; limited personal settings for staff    | Backend contract missing for business settings              | Owner launcher; proposed route                      |

The six core dock destinations remain stable so the OS chrome does not change meaning between roles.
Settings may add optional shortcuts to the dashboard and to reserved optional dock slots, but it must
not remove Home, Profile or a core workflow while the user is serving a table. Optional apps must be
filtered again by the backend role and access state.

## Settings proposal and backend dependency

The requested “add applications from Settings” and “should receipts exist” behavior is business
configuration, not merely local UI state. The current backend has no settings resource in README,
Swagger or Postman. The web client must therefore stop at a documented contract dependency until the
owner and backend agree on the shape.

The smallest contract to discuss is an owner-managed business settings resource, for example:

```text
GET   /v1/businesses/{businessId}/settings
PATCH /v1/businesses/{businessId}/settings
```

Candidate fields, subject to backend approval:

- `launcherApps`: optional application ids enabled for this business;
- `dockApps`: optional shortcuts in addition to the stable core dock;
- `receiptPolicy`: an explicit policy such as `OPTIONAL` or `DISABLED`, rather than a client-only
  boolean;
- a version or equivalent concurrency rule if settings can be edited from multiple devices.

The backend must define before web implementation:

1. whether settings are business-wide or per user/device;
2. whether staff can read them and whether each role has a filtered view;
3. whether disabling receipts only hides the UI or also rejects receipt creation server-side;
4. the default policy for existing businesses;
5. the allowed application ids and role/access filtering rules;
6. the authorization, validation, error codes and concurrency behavior.

Until this is decided, the receipt button remains controlled by the existing receipt contract and
backend permissions. The frontend must not hide it based on an unsaved local preference and must not
claim that receipt printing is disabled for a business.

## API coverage audit

Before implementing the new surfaces, refresh `docs/openapi.json` from the current backend
`/docs-json`, regenerate `src/lib/api/schema.d.ts`, and compare the generated paths with the Postman
collection. Keep one custom hook per endpoint used by a component.

The coverage review should classify every request into one of three groups:

- **User-facing and required:** auth, business selection, billing, profiles, staff management,
  catalog, tables, bills, reports, receipts, stock and QR menus.
- **User-facing but nested:** invoice requests and fiscal/receipt operations belong inside bill detail
  and close workflows instead of becoming duplicate top-level navigation items.
- **Not a browser feature endpoint:** health/readiness, the iyzico webhook, and server-side callback
  handling. The dashboard may show a clearly labelled API health state only if the health endpoint is
  intentionally exposed through a dedicated hook; webhook endpoints are never called by the browser.

The audit must also verify that every API hook handles stable backend behavior: cursor pagination,
`FULL`/`READ_ONLY`/`NONE`, role-based `403`, `FEATURE_DISABLED`, `VERSION_CONFLICT`, `If-Match`,
`Idempotency-Key`, `ETag`/`304` where applicable, and server-owned totals and statuses.

## Proposed implementation order

These are future items; only the planning item is approved by this document.

1. Refresh the current OpenAPI snapshot and produce an endpoint-to-feature coverage report.
2. Add role-aware login intent, post-login `me` routing, membership chooser behavior and role matrix
   tests without adding a client role authority.
3. Add the `CASHIER`/`WAITER` staff workspace and make the dashboard launcher role-aware.
4. Add optional Stock and QR Menu applications, using the existing hooks and backend access rules.
5. Keep invoices, receipts and fiscal outcomes discoverable inside the bill workspace and add any
   missing nested UI states.
6. After backend settings are approved, add Settings, optional launcher/dock configuration and the
   receipt policy UI.
7. Add API coverage guards and Playwright checks for signed-out, owner, cashier, waiter,
   read-only and no-access states in both locales and the mandatory viewport matrix.

Every implementation item must include hook MSW tests, component tests, role/access tests, an e2e
flow, no-horizontal-overflow checks at 320 px, both locales, and a separate Conventional Commit.

## Additional product ideas

- Add a lightweight “system status” card to the dashboard using browser connectivity plus an explicit
  backend health result. Never label browser online status as backend health.
- Use `bill.updated` as a live attention signal for the staff workspace, then refetch exact bill/table
  state from HTTP because realtime events are hints, not the source of truth.
- Add a “recent tools” section backed by client-only UI state, with no tenant data or tokens stored in
  localStorage/sessionStorage.
- Treat Stock and QR Menus as optional first-party tools that can be enabled by plan/access state,
  not as permanently visible clutter in every cafe.
- Add a future “shift” design only after the backend can provide shift ownership, start/end state,
  timezone, audit history and role-safe reporting.

## Non-goals

- No separate staff token type or staff login endpoint in the web client.
- No client-controlled role, tenant id, subscription status, receipt status or business settings.
- No localStorage/sessionStorage token or tenant persistence.
- No card collection or payment processing in the web client; bill payment remains backend
  bookkeeping and iyzico remains SaaS subscription checkout only.
- No backend edits from this repository. Missing settings routes must be added and documented in the
  backend repository before the corresponding web item starts.
