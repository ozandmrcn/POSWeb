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

- persistent app identity and active business context;
- shift and notification awareness;
- profile, theme and locale controls;
- a dock/launcher-like navigation that changes density by viewport;
- a clear active-tool state;
- a content workspace that can grow without horizontal page overflow.

The chrome should be recognizable across every route, but it must not consume the space needed for
service work.

### Workspaces

Each screen is a first-party tool, not a recolored copy of the dashboard.

| Screen           | Mental model               | Primary question                              | Signature interaction                         |
| ---------------- | -------------------------- | --------------------------------------------- | --------------------------------------------- |
| Dashboard        | Command center             | What needs attention now?                     | Scan the shift, floor pulse and quick actions |
| Tables           | Live floor map             | Which table needs service?                    | See status at a glance and open a bill        |
| Bills            | Transaction workspace      | What is on this account?                      | Add, review, move, pay or close safely        |
| Menu             | Catalog studio             | What can we sell today?                       | Browse, search and manage categories/products |
| Reports          | Business intelligence      | How did the shift perform?                    | Read summaries, trends and ranked products    |
| Staff            | People hub                 | Who is working and what can they do?          | Manage members, roles and invitations         |
| Profile/settings | Identity and configuration | Who am I and how is this business configured? | Update profile and business settings          |
| Subscription     | Account and access center  | What access does this business have?          | Understand status and manage subscription     |

## Dashboard composition

The dashboard is the home workspace and should be composed in this order:

1. Context header: greeting or shift state, active business, last-updated/live indicator and
   notifications.
2. Hero command surface: a short operational message plus the most important next action, such as
   opening the floor or continuing service.
3. Shift metrics: a small set of useful, scannable values. Do not overload the first screen with
   charts.
4. Floor snapshot: free, occupied, waiting or attention-needed tables with clear status semantics.
5. Shift pulse: recent activity, payments or team changes, always sourced from the backend once the
   endpoint exists.
6. Quick actions: new order, menu, daily report and team actions. These must be large enough for
   touch and placed where a thumb can reach them.

Until a dashboard contract exists, preview data must be labelled as preview/demo. The UI must reserve
space for loading, empty, read-only, feature-disabled, error and stale-data states rather than hiding
them in ad hoc text.

## Responsive workspace modes

The rules in `AGENTS.md` are binding. This brief adds the product composition:

- Phone: one focused column, bottom dock, full-screen sheets/drawers, primary actions in the thumb
  zone. Never make a user decode a dense desktop dashboard on a phone.
- Tablet portrait: two-pane composition where useful, with the side rail and a clear list/detail or
  floor/activity relationship. Cards can become wider and more visual.
- Tablet landscape: three-pane POS rhythm where the screen supports it: floor/tables, active bill or
  task, and menu/detail. Preserve readable touch targets and avoid cramped desktop tables.
- Desktop: full labelled sidebar, denser information and more simultaneous context, while keeping the
  same route mental models and primary actions.
- All sizes: Turkish copy may grow significantly, 320px must not scroll horizontally, zoom must remain
  enabled, and orientation changes must not destroy the current task.

## Visual and motion language

- Use semantic D8 tokens only; never hard-code a one-off screen color.
- Prefer layered surfaces, clear status color, intentional rounded geometry and strong grouping over
  decorative noise.
- Use the display/body type pairing already established by the design tokens.
- Give every screen one visual signature (floor map, transaction list, catalog grid, report chart,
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
