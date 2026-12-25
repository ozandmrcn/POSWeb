<!--
  Purpose: Records the confirmed stack and product decisions for the POS web client.
  These decisions guide implementation; revisit a decision only when the recorded
  "Revisit if" condition applies, and record the change here before coding it.
-->

# Decisions

This file records the approved decisions for the POS web client (`POSWeb`).
Each item states the decision, the reason, the rejected alternative, and when to
revisit it. The backend (`POSBackend`) remains the source of truth for business
rules and API contracts.

## D1 - Project layout

- **Decision:** Use one Next.js project with App Router route groups
  `(marketing)`, `(app)`, and `(admin)`. Keep the groups splittable so the POS
  app can move to its own subdomain or project later.
- **Reason:** A single project keeps shared UI, auth, i18n, types, and tooling in
  one place while the product is small, and route groups already separate the
  three surfaces by URL and layout.
- **Rejected alternative:** Separate Next.js projects for marketing, app, and
  admin. Rejected for now because it duplicates setup and makes shared auth/type
  changes harder before the boundaries are proven.
- **Revisit if:** The app's deploy cadence, performance budget, or access
  controls diverge enough that a separate project/subdomain is clearly simpler
  than keeping route groups isolated.

## D2 - Token storage and session transport

- **Decision:** Keep the refresh token in an `httpOnly`, `secure`, same-site
  cookie managed by thin Next.js route handlers. Keep the access token in memory
  only. Authenticate the WebSocket with the Socket.IO auth payload only (never a
  token in the query string).
- **Reason:** This matches the backend rules (short-lived access token, rotating
  refresh token, admin and user tokens not interchangeable) while keeping
  refresh tokens out of browser-readable storage. Socket.IO auth payload avoids
  leaking tokens into URLs, logs, and browser history.
- **Rejected alternative:** Storing tokens in `localStorage`/`sessionStorage`.
  Rejected because browser-readable storage is weaker against XSS and conflicts
  with the project security rules.
- **Revisit if:** The hosting topology makes same-origin cookie route handlers
  impractical (for example a fully separate app origin with no safe proxy path),
  or the backend adds an approved browser-session mechanism that provides equal
  or better security.

## D3 - UI kit

- **Decision:** Use Tailwind CSS and shadcn/ui.
- **Reason:** Tailwind fits the mobile-first, token-driven responsive rules, and
  shadcn/ui provides accessible primitives that can be adapted to POS touch
  targets and tablet layouts without locking the project into a heavy runtime
  theme system.
- **Rejected alternative:** A prebuilt component suite with fixed styling and
  heavier runtime assumptions. Rejected because POS screens need tight control
  over spacing, touch targets, and responsive layout.
- **Revisit if:** The team needs a component library with stronger built-in
  enterprise patterns than shadcn/ui can reasonably provide for this scope.

## D4 - Locale selection order

- **Decision:** Resolve locale in this order: saved user choice (cookie), then
  browser `Accept-Language`, then hosting country hint (Turkey means `tr`), then
  `en`. A manual language switch always wins and is remembered.
- **Reason:** The saved choice respects explicit intent, browser language covers
  first-time visitors, and the country hint gives a sensible Turkey default when
  language preference is unavailable. `en` is the safe final fallback.
- **Rejected alternative:** Using only browser language, or only geolocation.
  Rejected because browser language can miss the desired Turkish default in some
  cases, and geolocation alone would ignore explicit user preference.
- **Revisit if:** Product analytics show the default is wrong for a large share
  of users, or hosting no longer provides a reliable country hint.

## D5 - Admin panel scope

- **Decision:** The first admin panel scope is: business list/detail, business
  close/reopen, subscription grant/extend/revoke/cancel/history, and user
  create/deactivate.
- **Reason:** This covers the backend administration operations already available
  and needed to operate the SaaS (business lifecycle, entitlement control, and
  basic user management) without building a broad internal tool.
- **Rejected alternative:** Building the full set of possible admin operations
  before the core operational flows are validated. Rejected to keep Phase 9
  focused and avoid UI for backend capabilities that are not yet needed.
- **Revisit if:** Support workflows require more admin actions (for example audit
  browsing, member management, or deeper billing inspection) and the backend
  endpoints/contracts are ready.

## D6 - Node version

- **Decision:** Use Node.js `26.x` for POSWeb, matching the backend's declared
  Node version unless Vercel does not support it.
- **Reason:** The backend currently declares Node 26 (`.github/workflows/ci.yml`
  sets `NODE_VERSION: '26'`), so using the same major version reduces local and
  CI drift between repos.
- **Rejected alternative:** Picking an unrelated LTS version for the web repo.
  Rejected because it would add avoidable environment differences between the web
  and backend during development.
- **Revisit if:** Vercel drops or changes Node 26 support, or the backend changes
  its declared Node major version.

**Verification note (2026-12-14):** I checked `C:\Users\ozanp\Desktop\POSBackend`
and did not find a `.nvmrc` file. The backend's Node version is declared as `26`
in `C:\Users\ozanp\Desktop\POSBackend\.github\workflows\ci.yml`
(`NODE_VERSION: '26'`). I verified Vercel's supported Node.js versions from the
official Vercel docs (`https://vercel.com/docs/functions/runtimes/node-js/node-js-versions`,
last updated 2026-02-27), which list `26.x` (default), `24.x`, and `22.x`.
Because Vercel supports `26.x`, the selected version is `26.x`.

## Backend settings the web needs

These are backend `.env` settings owned by the backend. The web repo does not
change them; the owner/configurator sets them in the backend environment.

| Setting | Local example | Purpose |
| --- | --- | --- |
| `CORS_ORIGINS` | `http://localhost:3001` | Allowed browser origin for the backend HTTP API and `/ws` Socket.IO namespace. Use the exact web origin (comma-separated when multiple). |
| `WEB_URL` | `http://localhost:3001/en/payment` | Backend iyzico callback redirect target. After verification the backend redirects here with only `?status=success` or `?status=failed`; it never grants access by itself. |
| `TRUST_PROXY` | empty locally; usually `1` behind a trusted proxy | Tells the backend how many proxy hops to trust for client IP/rate limiting. Leave empty for direct local access. |

Notes:
- Local web runs on `http://localhost:3001`; local backend runs on `http://localhost:3000`.
- The web must not add `/v1` to `NEXT_PUBLIC_API_URL`; the client composes API paths.
- Production/preview values must use the real deployed web origins/URLs and must
  be reported to the backend owner before testing hosted flows.
- **Client IP forwarding risk (recorded 2026-12-15, plan 3.2):** backend calls
  made by our `/api/auth/*` route handlers originate from the web server (for
  example Vercel), not from the user's browser. Unless the real client IP is
  forwarded in `X-Forwarded-For` (the 3.2 handlers forward the platform's
  `x-forwarded-for`/`x-real-ip` and `x-forwarded-proto` headers) and the backend
  trusts it via a correctly set `TRUST_PROXY` for the actual proxy topology, the
  backend sees one shared server IP for all users, so per-IP rate limiting and
  IP-based logging/controls cannot distinguish users. The backend owner (not
  this repo) sets/verifies `TRUST_PROXY`; setting it too high would let clients
  spoof forwarded headers. This was not verified against a hosted backend.

## D7 - State management and API hooks

- **Decision:** Server data (anything from the backend) lives ONLY in TanStack
  Query. Zustand holds client-only state: the in-memory access token and session
  status (signed out / claim-less / active business), the active business id,
  selected table, open panels/sheets, and transient UI preferences.
- **Zustand rules:** never use the `persist` middleware or any storage for tokens
  or tenant data (the AGENTS.md token rules win). Stores are created per
  request/provider (no module-level global store shared on the server). Switching
  business or signing out resets every store and clears the Query cache. Never copy
  server data into Zustand.
- **Hooks:** every backend endpoint gets exactly one custom hook in
  `src/features/<area>/hooks/` (reads use `useQuery`, writes use `useMutation`),
  named like `useBills`, `useCloseBill`. Components never call fetch or the API
  client directly. Query keys come from a per-feature key factory and always
  include the active business id. Hooks own Idempotency-Key, If-Match, error-code
  mapping, cache invalidation and optimistic updates (never invented totals). Each
  hook ships with a test (MSW).
- **Reason:** TanStack Query is the single source of truth for server data; Zustand
  is small and fast for ephemeral UI state.
- **Rejected alternative:** Redux Toolkit (heavier), Zustand for server data
  (duplicate source of truth, stale and cross-tenant risk), calling the API client
  from components (scattered logic).
- **Revisit if:** store boilerplate grows or SSR hydration problems appear.
- **Note:** this adds `zustand` to the stack; it is installed in the item that
  first needs it (3.2), not now.
- **Superseded in part by D11 (2026-12-15):** the in-memory access token and
  session status are NOT held in a Zustand store. The framework-free
  `SessionManager` from item 3.2 stays the session store (see D11); the
  no-persist rule above still applies to all client-only state. A container
  for other client-only UI state (selected table, panels) is a later decision.

## D8 - Visual identity

- **Decision:** The product is a cafe POS used one-handed at the counter, so the
  identity is warm, clear and fast to read, not a generic SaaS look. Direction: a
  distinctive brand color palette (warm primary plus an accent, light and dark), a
  deliberate type pairing (display + highly legible body, both with Turkish
  characters), rounded friendly shapes, food and coffee flavored illustrations for
  empty states, and consistent status colors (free table, occupied, paid,
  read-only, error) that meet WCAG AA contrast. Tokens stay in `globals.css` and
  all dimension rules in AGENTS.md remain binding (44/48 px targets, 16 px body,
  320 px min, no hover-only).
- **Process:** the agent doing item 1.6 must load and follow the `frontend-design`
  skill if it is available, propose 2 palette/typography options with a short
  rationale, and ask the owner to pick before applying. Brand name, logo and final
  copy are owner inputs.
- **Reason:** a cafe POS should feel warm and fast, not generic.
- **Rejected alternative:** keeping the neutral shadcn defaults; fully custom
  component library.
- **Revisit if:** the owner supplies a brand guide or a logo.

## D9 - Theme switcher and default theme

- **Decision:** Users can choose Dark, Light or System manually. The DEFAULT is Dark: a
  visitor with no saved choice gets the dark theme regardless of the device setting.
  System (follow `prefers-color-scheme`) remains a selectable option. The choice is
  stored in a first-party cookie (for example `theme`, one year, `SameSite=Lax`, not
  `httpOnly` because the client switcher writes it) and read on the server so the
  first HTML already has the right theme with no flash. No new npm package (`next-themes`
  is not in the Stack; it would need owner approval).
- **Reason:** Dark suits the counter and the brand's warm look, and a cookie avoids a
  wrong-theme flash, consistent with the locale cookie.
- **Rejected alternative:** System as default (owner preference is dark), `localStorage`
  (server cannot read it, causes flash), `next-themes` (new dependency).
- **Revisit if:** analytics or feedback show readability problems in bright cafes, the
  cookie conflicts with caching, or the owner approves `next-themes`.
- **Note:** the theme cookie is a functional cookie and must be listed on the cookies
  legal page (PLAN item 2.4) as such.

## D10 - One product, all roles and platforms

- **Decision:** All business logic lives in the backend. The goal is ONE product running on all
  platforms (web, Android, others) and all roles (waiter, cashier, owner, customer), not
  separate apps per role. Offline support is built in the mobile app with a local queue that
  syncs when online; the web client is online-only and does not need offline support. The
  backend only needs replay-safe (idempotent) APIs.
- **Reason:** One product keeps every role and platform consistent with a single backend
  contract; clients stay thin and never own business rules. Offline queuing belongs to the
  mobile client, and replay-safe backend APIs make that queue safe to resend.
- **Rejected alternative:** Separate apps per role (waiter app, cashier app, owner app,
  customer app). Rejected because it duplicates UI, auth and business logic across platforms
  and drifts from the single-backend contract.
- **Revisit if:** A platform's constraints cannot be met by the shared web client plus mobile
  offline queue, or the owner decides role-specific apps are worth the duplication.

## D11 - Session store: framework-free SessionManager (owner decision, 2026-12-15)

- **Decision:** The web session store stays the framework-free `SessionManager`
  built in item 3.2 (`src/lib/session/session.ts`): in-memory access token and
  session status only, no persistence, no storage APIs. React binds to it with
  `useSyncExternalStore` over its subscribe/getState API. Zustand is not
  installed for the session. (Recorded from the owner's task labels D8/D9/D10
  for plan 3.3; numbering continues after the existing D10 to avoid collisions,
  so this decision is D11 here.)
- **Reason:** The manager already implements the D2 rules (single-flight
  refresh, rotation, cross-tab lock/channel) with tests; its React surface is
  exactly subscribe + snapshot, which `useSyncExternalStore` consumes directly.
  Adding a store library now would duplicate a working, tested API and add a
  dependency whose `persist` middleware is a standing token-storage risk.
- **Rejected alternative:** Installing Zustand and moving the session into a
  store. Rejected for now; the PLAN.md wording that named a Zustand store for
  item 3.2/3.4 was corrected in the same change.
- **Revisit if:** Client-only UI state grows beyond the session (several
  stores with cross-store resets) or the manager's hand-rolled subscription
  becomes a maintenance problem.

## D12 - After register, sign in automatically (owner decision, 2026-12-15)

- **Decision:** After a successful `POST /v1/auth/register` (which returns no
  token and creates no business), the web client immediately logs the user in
  with the same email and password from the form, then lands on the signed-in
  placeholder (D13). The password is passed only to that login call: it is
  never stored (no storage, no state retained after submit) and never logged.
  If the automatic login fails, the user is sent to the login screen with a
  translated "account created, please sign in" notice.
- **Reason:** Registration alone leaves a claim-less account that still needs
  a separate manual login; the credentials are already in hand, so one extra
  step only adds friction and a dead-end screen.
- **Rejected alternative:** Sending the user to the login screen after every
  registration, or keeping the password around for a later retry. Storing
  credentials anywhere was rejected outright.
- **Revisit if:** The backend makes register return a session (tokens), which
  would replace the second call.

## D13 - Signed-in landing until 3.4/3.5 (owner decision, 2026-12-15)

- **Decision:** Until items 3.4 (first business/business switching) and 3.5
  (route protection and access state) exist, a signed-in user — with or
  without a business — lands on a minimal placeholder page under the `(app)`
  route group stating that sign-in worked and the next step is coming, with a
  sign-out button. No route guards are built in 3.3; the page is replaced by
  3.4/3.5 (recorded in a code comment, no TODO).
- **Reason:** Login must land somewhere real and testable today without
  pretending the claim-less and access-level routing of 3.4/3.5 already
  exists.
- **Rejected alternative:** Building partial guards or business routing inside
  3.3 and finishing them later. Rejected to keep one item per scope.
- **Revisit if:** Item 3.4 lands (claim-less users go to create-business) and
  item 3.5 adds the guards; the placeholder is deleted then.

## D14 - POS operating-system experience (owner direction, 2026-12-16)

- **Decision:** The authenticated web client is one cafe POS operating system. The dashboard is its
  command-center workspace and the app shell is its system chrome/dock. Each major route is a
  first-party tool with a distinct job and interaction model, while all routes share the same brand,
  context, accessibility and responsive rules.
- **Reason:** The owner wants the product to feel like entering the cafe's own operating environment,
  especially on tablets, rather than opening a generic SaaS admin panel. The supplied Menulux page and
  screenshot are inspiration for information hierarchy and polished card surfaces only.
- **Product shape:** dashboard = command center; tables = live floor map; bills = transaction
  workspace; menu = catalog studio; reports = intelligence; staff = people hub; profile/settings =
  identity/configuration; subscription = account/access center.
- **Interaction principles:** progressive disclosure, fast thumb-zone primary actions, persistent
  business/shift/user context, purposeful motion with reduced-motion support, honest loading/empty/
  read-only/error states, and tablet-first workspace composition.
- **Rejected alternative:** repeating one generic dashboard/card template on every screen, or cloning
  the referenced competitor's branding and layout.
- **Revisit if:** the owner supplies a formal brand guide, a dedicated tablet/native product replaces
  the web POS, or real user research shows that a workspace model harms counter speed.

## D15 - Reports chart implementation (owner decision, 2026-12-18)

- **Decision:** Use lightweight CSS bars for the reports workspace. Do not add a chart package or
  create a new runtime dependency.
- **Reason:** Reports only need a small number of server-backed comparisons, so CSS bars keep the
  initial POS bundle small, work on touch tablets, and let the existing responsive layout show the
  same values as the accessible lists without introducing another chart abstraction.
- **Rejected alternative:** A lazy-loaded chart library, which would add dependency and bundle
  maintenance for a surface that does not currently need axes, zooming or interaction-heavy charts.
- **Revisit if:** Reports gain time-series navigation, tooltips, zooming, or other chart interactions
  that CSS bars cannot represent accessibly.

## D16 - Public QR menu indexing (owner decision, 2026-12-18)

- **Decision:** Public QR menu pages are indexable. Owners may share the stable QR link directly with
  customers, and the page must not opt out of search indexing.
- **Reason:** The menu is a customer-facing publication, and discoverability is useful when an owner
  shares the link outside the physical QR code.
- **Rejected alternative:** `noindex`, which would limit the menu to scans and direct links.
- **Revisit if:** the owner requests private campaign menus, a menu contains sensitive business data,
  or customer search behavior shows that indexing harms the product.

## D18 - Camera barcode scanning (owner decision, 2026-12-18)

- **Decision:** Use `@zxing/browser` for camera barcode scanning. Keep manual entry and
  keyboard-wedge/Bluetooth scanner input as the fallback, and lazy-load the camera decoder.
- **Reason:** The browser `BarcodeDetector` API is not consistently available across the POS browser
  targets, while ZXing provides webcam decoding for multi-format 1D/2D barcodes without changing the
  backend contract.
- **Safety requirements:** Request camera permission only after an explicit user action, show clear
  permission/no-camera/error states, stop every `MediaStreamTrack` when the dialog closes, and never
  store camera frames or images.
- **Rejected alternative:** Relying only on native `BarcodeDetector`, because its browser support is
  limited and would make camera scanning unavailable on supported POS devices.
- **Revisit if:** the web POS becomes a dedicated native app or browser support becomes reliable across
  all supported tablet and desktop targets.

## D19 - Corporate / Employee choice at sign-in and registration (owner decision, 2026-12-24)

- **Decision:** Both `login-form.tsx` and `register-form.tsx` share a two-option selector:
  **Corporate** (`corporate`) and **Employee** (`employee`). The choice only selects the first screen
  and default workspace group; it is never sent to the backend and never grants or removes access.
  The last choice is saved on the device as a plain UI preference (`posweb.accountIntent`). Role and
  business authority always come from the backend membership.
- **Reason:** One account can own one cafe and work as a cashier or waiter at another. Grouping
  workspaces by owner vs. staff intent keeps onboarding and switching clear without separate accounts.
- **Rejected alternative:** Separate login endpoints or storing a role flag on the client, which
  would drift from backend membership truth.
- **Revisit if:** the backend introduces distinct account types or server-persisted UI preferences.
- **Update (2026-12-25):** Removed the selector from both `login-form.tsx` and
  `register-form.tsx` so sign-in and registration are single forms. Backend memberships determine
  the destination (`/dashboard` for one membership, `/signed-in` for zero or multiple).
  `/signed-in` continues to group workspaces into Corporate and Employee tabs and offers both
  creating a business and redeeming an invite code.
