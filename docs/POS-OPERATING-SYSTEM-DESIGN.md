# POS Operating-System Design Brief

This is the product design handoff for the authenticated POS experience. Read it before designing or
implementing an app screen. It turns the owner's direction into a shared model that another agent can
apply without guessing.

## North star

The web app should feel like the cafe's own operating system. Opening the app should feel like entering
a calm, capable operations environment: the current shift is visible, the floor is understandable,
important work is one or two taps away, and every tool feels like it belongs to the same product.

This is not a generic SaaS admin dashboard. It is a POS workspace used during service, often with one
hand on a tablet and little time for hunting through menus.

## Reference boundary

The owner supplied a Menulux restaurant POS page and a screenshot of its product cards:

- Reference: <https://www.menulux.com/restoran-otomasyonu/pos-sistemi/restoran-adisyon-programi#fiyatlar>
- The reference is useful for card hierarchy, visual confidence, strong CTA treatment and product
  segmentation.
- It is not a request to copy Menulux. Do not reuse its brand, copy, imagery, exact layout or visual
  identity. Our product remains an original warm cafe POS based on decision D8.

## The system model

### System chrome

The authenticated shell is the operating-system chrome:

- persistent app identity and active business context through the unified bottom OS dock;
- shift and notification awareness;
- dashboard-owned profile, theme and locale controls;
- a single bottom OS dock across every route and viewport (square on phones, floating when it fits);
- a clear active-tool state;
- a content workspace that can grow without horizontal page overflow.

The chrome should be recognizable across every route, but it must not consume the space needed for
service work. It is one persistent system layer: changing from Tables to Menu changes the
active application, not the operating environment. Dashboard owns the system status/header controls
(time, business context, theme, locale and session center). Tool screens do not render a generic SaaS
header or a left sidebar; their persistent bottom dock is the system chrome, while each tool
owns its own compact workspace toolbar when needed.

### Navigation contract

The global navigation has one stable identity across all routes and viewports:

- All viewports (phone, tablet portrait, tablet landscape, desktop): a single persistent
  bottom OS dock (`data-os-dock="true"`) rendered by `AppShell` with Home (`/dashboard`), Tables,
  Menu, Analytics and Profile. Keeping five core destinations guarantees at least 44×44 px
  touch targets even on 320 px phones without horizontal overflow.
- Dock shape (owner decision, 2026-12-24): below `sm` it is a square bar that covers the full bottom
  edge. From `sm` it is the rounded floating dock, but only when every pinned app fits; otherwise it
  stays square until the next breakpoint with room.
- The floating dock lies over the page: the area on both sides of it shows the page itself, never an empty
  strip. The scroll area is padded by the dock height, so the last item scrolls clear of the dock.
- Secondary and account destinations (Staff, Subscription and Workspaces) are launched from the
  Dashboard home launcher, and Workspaces (`/signed-in`) remains reachable from the Dashboard
  header.
- Inside each app: feature tabs and filters belong to the workspace, not the global dock. Tables may
  have floor/section controls, and Menu may have category/product
  views without changing the OS chrome.
- Dashboard: the launcher is the home app and owns the special home header; it shares the exact
  same `AppShell` bottom OS dock without rendering a duplicate dock.

The left side is never used for a global sidebar/rail, and the right side of a desktop layout is
reserved for app context such as Recent apps, bill details or payment controls.

### Workspaces

Each screen is a first-party tool, not a recolored copy of the dashboard.

| Screen           | Mental model               | Primary question                              | Signature interaction                         |
| ---------------- | -------------------------- | --------------------------------------------- | --------------------------------------------- |
| Dashboard        | Command center             | What needs attention now?                     | Scan the shift, floor pulse and quick actions |
| Tables           | Live floor map             | Which table needs service?                    | Tap a table to open its order screen          |
| Menu             | Catalog studio             | What can we sell today?                       | Browse, search and manage categories/products |
| Analytics        | Business intelligence      | How did the shift perform?                    | Read summaries, trends and ranked products    |
| Reports          | Chronological history      | What happened, and what was issued?           | Walk closed bills, receipts and audit history |
| Staff            | People hub                 | Who is working and what can they do?          | Manage members, roles and invitations         |
| Profile/settings | Identity and configuration | Who am I and how is this business configured? | Update profile and business settings          |
| Subscription     | Account and access center  | What access does this business have?          | Understand status and manage subscription     |

### Overview, Analytics, and Reports

These three names are distinct, not synonyms:

- **Overview** (PLAN 16.6) is the live operating view: current table occupancy and the hourly sales
  progression. Its primary question is "what is happening right now?", so it leads with the floor
  and a left-to-right `00`–`23` hourly progression, never with a historical range.
- **Analytics** (`/analytics`, PLAN 16.4) is the current read-only intelligence workspace. Its
  primary question is "how did this day or range perform?", so it owns the daily and range report
  summaries, breakdowns and ranked products from `GET /v1/reports/daily` and `/v1/reports/range`.
- **Reports** (PLAN 16.5, which may reclaim the legacy `/reports` path) is chronological history:
  past closed bills, issued receipts, explicit reprints marked as copies, and append-only correction,
  void or audit views only where the backend contract supports them. Its primary question is
  "what happened, and what was issued?".

Analytics keeps the old `/reports` URL as a temporary redirect for existing links. The Reports
screen must not be a second copy of the analytics charts, and Overview must not present historical
range data as current occupancy. Preview or fallback data is always labelled and never presented
as backend truth.

## Dashboard composition

The dashboard is an independent OS home/launcher, not a report page. It should feel closer to a
mobile Linux tablet home screen than to an analytics SaaS landing page:

1. System header: product identity, current time/date, active business context when available and
   device/system status.
2. Application launcher: large first-party app cards for Tables, Menu, Analytics, Staff and
   Subscription. Each card has its own icon, semantic tone, title, short purpose and clear route.
   The launcher is a fixed-height OS pager rather than a vertically scrolling grid: cards are grouped
   into two-row pages, touch swipes move between pages, and translated dot indicators show the active
   page. This keeps the dashboard usable at tablet landscape height even when more applications are
   available than fit on the first page.
3. System monitor: compact Internet, backend server and WebSocket indicators. Browser connectivity is
   not a substitute for backend health; each signal is shown independently and never grants access.
   Each indicator presents its result as text beneath the label so status does not depend on a large
   color dot.
4. Notifications: a small, borderless dashboard rail reserved for backend-fed operational notices.
   Individual notices own their surface treatment and use a short entrance animation when a new
   notice arrives; until the request is implemented, the surface uses clearly temporary localized
   placeholders. Development builds may expose a navbar-only test action for generating local notices.
5. Application dock: persistent home and navigation destinations. It is the launcher chrome, not
   a second business-data navigation tree.

The dashboard does not include a configurable quick-access panel. Navigation customization belongs to
the persistent dock and the launcher itself; removing the duplicate shortcut list keeps the tablet
workspace wide enough for the application grid.

The dashboard should not lead with revenue, table occupancy, charts or a hero CTA. Those belong inside
their first-party applications. A later dashboard contract may add small widgets, but widgets must not
turn the home screen back into a generic report grid.

### Tables and the order screen

Tables is only the floor map: there is no detail pane. Every table, free or occupied, opens its own
order screen (`/tables/{id}/order`) with one tap. An occupied card shows the table name, who opened
the bill, the total and a clock that ticks every second, and a "Paid" label once nothing is left to pay
while the bill is still open; "…" holds the less frequent actions.

Linked tables share one bill and are shown as one group card at the start of the floor grid:

- The card is part of the grid and covers one cell per member: two linked tables are as wide as two
  tables plus the gap. When a row is too short it becomes a block with as few spare cells as
  possible (four tables on three columns are 2 x 2). Other
  tables fill the cells beside it.
- One frame holds a link icon, the joined name ("Table 1 + Table 20"), one total, one clock, one "…"
  button and a button per member. The amount is never repeated per table. The icon and the name carry
  the meaning; the frame color only supports them.
- Every member opens the same order at its own address. The order and payment screens and the kitchen
  ticket use the joined name.
- A group has no size limit. Members wrap inside the frame (at least 48 px high), and a long joined name
  is cut to one line; tapping it shows all of it in place.
- Merging lets the user pick free and occupied tables and shows which bills are combined. Separating
  shows the backend's amount for every table first. A refused separation explains the payment that
  blocks it. Moving and transferring wait until the tables are separated.

Table areas ("Area" / "Salon": terrace, garden; owner decision, 2026-12-24) are tabs above the floor grid:

- "All" comes first and lists every table. It is not a record: it exists only while at least one table has
  no area, also when the cafe has no area at all. After it come the areas in the owner's order, each with
  its table count. An area without tables keeps its tab and explains that it is empty.
- On "All" every card names its area, or "No area", once the cafe has an area. Inside an area only a group
  that also has members elsewhere names its areas.
- A linked group is one card, shown whole in every area that has one of its members. Counter and takeaway
  sales belong to no area and lead every tab.
- The open tab is in the address (`?area=`), so the order and payment screens return to it. An unknown,
  deleted or no longer applicable tab opens the first one. Two areas may share a name, so tabs are
  told apart by id, and an id is never shown.
- When only the area list fails, every table is shown with a message: service must not stop.
- The tabs are one row that scrolls inside its own labelled container (44 px targets, arrow keys). The open
  tab has a check mark and a filled background. Long names are shortened.
- Areas are managed in Settings > Areas; the floor links there for users with an area permission. Unlike the
  other settings, areas belong to the whole cafe, and the section says so.
- Where a table is chosen or printed, its area is written in front of it, "Terrace · Table 1", as soon as the
  cafe has an area. Logs show the area name stored at that moment, not the current one.

Counter and takeaway sales (owner decision, 2026-12-24; they replace the removed Bills app):

- "Counter sale" and "Takeaway" in the Tables header (OWNER/CASHIER) open the order screen without a table.
  The bill is created on Save, so looking creates nothing.
- Every open sale is a card of the same size as a table, in front of all tables, newest first. Its name is
  "Counter" or "Takeaway", with the customer name when the bill has one.
- It uses the same order and payment screens and the same "…" menu. It can move onto a free table; there
  is nothing to merge or separate.

The order screen is the waiter's tool and is designed for a phone in one hand first:

- Phone: search, categories and large product tiles, with the item count, total and Save in a bar above
  the dock. The bar opens the order as a bottom sheet.
- Tablet and desktop: products on the left, the order always visible on the right; from `lg` the
  categories become their own column.
- Phone held sideways: total and Save share one row, and search and categories share another.
- Changes are a local draft until Save. Opening a free table and leaving creates nothing. Leaving with
  unsaved changes asks first. While there are unsaved changes the total is labelled as an estimate,
  because only the backend knows the exact amount.
- Barcode entry and receipt printing follow the device settings. Printing is always a user action.

### Payment as a POS application

Payment is a focused transaction app inside Tables, not a generic form or SaaS checkout page. Its
primary surface should keep the bill, remaining total, payment method, amount entry, tendered cash and
change visible together. Cash/card actions are large 48px POS controls in the thumb zone; confirmation,
loading, conflict and failure states must preserve the bill context. The shell and theme remain stable
while the payment workspace changes mode, and the frontend never invents totals or payment status.

A table is paid on `/tables/{id}/pay`, designed for tablets first. Opened from the app it is the largest
dialog of the product; reloading the address shows the same screen as a full page (intercepting route
plus parallel `@modal` slot). Products are on the left, amounts and keypad in the middle, payment types
on the right; tablet portrait uses two columns and phones one.

- Tapping a product marks its amount for the next payment. Tapping a payment type takes the marked, typed
  or split amount, or everything that is left when nothing is chosen.
- Payments are a local draft with undo. Nothing is recorded before Save or one of the Pay buttons.
- Cash above a full payment stays on the bill when the table stays open. It is shown in green as "Change", also before saving,
  under the amount left, goes down as items are added, and disappears at zero or when the table closes.
- Products that recorded money already covers are ticked as "Paid"; what is ordered later stays open to pay.
- "Add discount" beside the total takes a percentage or an amount, for the whole bill or one product, with
  a reason. It changes the bill at once, so it waits while unsaved payments are listed. Discounts are listed
  above the payments and can be removed. The device setting "Discounts" hides the tools, never the amounts.
- Clicking outside closes the dialog. It asks first only when there are unsaved payments.
- The "…" menu of a table is a tile grid: pay, quick pay, cancel, print, move table, merge (or
  separate), transfer, send to kitchen. A waiter sees only merge or separate and send to kitchen. Quick pay takes the whole remaining amount with one tap;
  with nothing left to pay it closes the table. "E-invoice" is a disabled tile labelled "Coming soon"; the
  fiscal and e-document setting is locked off in the same way until the backend providers are ready. On phones, printing is only
  in this menu.

Until a dashboard contract exists, preview data must be labelled as preview/demo. The UI must reserve
space for loading, empty, read-only, feature-disabled, error and stale-data states rather than hiding
them in ad hoc text.

## Responsive workspace modes

The rules in `AGENTS.md` are binding. This brief adds the product composition:

- Phone: one focused column, square full-width bottom OS dock, full-screen sheets/drawers, primary actions in
  the thumb zone. Never make a user decode a dense desktop dashboard on a phone. When a tool has a
  running result (such as the order screen), its summary and primary action use reverse sticky
  (`sticky bottom-0`) directly above the bottom OS dock, so they stay reachable during scroll and
  never cover the last item when scrolled to the bottom.
- Tablet portrait: two-pane composition where useful, with the shared bottom OS dock and a clear
  list/detail or floor/activity relationship. Cards can become wider and more visual.
- Tablet landscape: three-pane POS rhythm where the screen supports it: floor/tables, active bill or
  task, and menu/detail, above the shared bottom OS dock. Preserve readable touch targets and avoid
  cramped desktop tables.
- Desktop: denser information and more simultaneous context above the same floating bottom OS dock,
  keeping the same route mental models and primary actions without a left sidebar. Side panes
  (such as the order on the order screen) stay visible while the main grid scrolls.
- All sizes: Turkish copy may grow significantly, 320px must not scroll horizontally, zoom must remain
  enabled, and orientation changes must not destroy the current task.

## Visual and motion language

- Use semantic D8 tokens only; never hard-code a one-off screen color.
- Prefer layered surfaces, clear status color, intentional rounded geometry and strong grouping over
  decorative noise.
- Use the display/body type pairing already established by the design tokens.
- Give every screen one visual signature (floor map, transaction list, catalog grid, analytics chart,
  people list, etc.) so the product feels unique screen by screen.
- Motion should communicate hierarchy and state: short entrance reveals, subtle hover/press feedback
  where a hover device exists, and clear transition between sheets/panels. No animation may block a
  payment, hide an error or create layout shift.
- `prefers-reduced-motion: reduce` disables non-essential movement while preserving state changes and
  focus visibility.

## Data, trust and accessibility

- Backend data is authoritative. The frontend never invents totals, roles, access, prices or payment
  state.
- Keep server state in TanStack Query and client-only interaction state in the approved client state
  layer; do not make the visual shell a second source of truth.
- Every action must have loading, disabled, error and success behavior appropriate to its backend
  contract. Access levels and roles change what is actionable, but backend `403` remains authoritative.
- Use semantic landmarks, visible focus, translated labels and at least 44px targets (48px for
  primary POS actions). Do not rely on color alone for table or bill status.

## Handoff checklist for every new POS screen

- What is this screen's unique job and signature interaction?
- Which operating-system context remains visible?
- What is the phone, tablet portrait, tablet landscape and desktop composition?
- What does the loading, empty, read-only, feature-disabled, error and success state look like?
- Which backend endpoint and hook own the data, and which values must never be client authority?
- Are all strings translated in both `en` and `tr`?
- Are motion, focus, zoom, safe areas and reduced motion covered?
- Has the mandatory viewport matrix been checked in a real browser or Playwright?
