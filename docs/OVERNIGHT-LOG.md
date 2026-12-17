# Overnight Run Log

Web POS client (POSWeb) supervised overnight run. Entries are written after each
PLAN.md item is completed, recording what changed and the test results.

## Rules followed (from autodev-instructions.txt)

- Work on branch `overnight/web`, never touch `main`, never force-push.
- Take the first unchecked, non-skipped PLAN.md item. Finish each item completely.
- Run all required tests in foreground. Commit one item per commit, push after every commit.
- Never write RUN COMPLETE. POSBackend is read-only.

## Entries

### 2026-12-17 — PLAN item 5.1a (Tables workspace sticky detail pane)

**What changed:**

- Checked off PLAN.md item 5.1a. The detail pane (`<aside data-tables-detail-pane>`) already carried the required classes: `sticky bottom-0` / `max-h-[45dvh]` / `overflow-y-auto` for `<lg` (reverse-sticky above the OS dock), and `lg:top-6` / `lg:self-start` / `lg:max-h-none` / `lg:overflow-visible` for `lg+` (top-sticky in the grid column). No implementation code change was needed.
- Fixed `tests/e2e/tables-sticky-pane.spec.ts`: the Turkish button label was `Yeni adisyon aç` but the actual translation in `messages/tr.json` is `Yeni hesap aç`. Corrected to match.
- Created `docs/OVERNIGHT-LOG.md` (was missing per overnight-prompt-web.txt).

**Test results:**

- Unit test `tests/unit/features/tables/tables-sticky-pane.test.ts`: 1/1 passed.
- E2E `tests/e2e/tables-sticky-pane.spec.ts`: 10 passed, 6 skipped (the 390x844 override tests only run under the phone project), 0 failed. Covers 320x568, 390x844, 768x1024, 1024x768, 1280x800 in both `en` and `tr`, with zero horizontal overflow and full-bottom scroll visibility.
- `npm run lint -- --max-warnings=0`: pass.
- `npm run i18n:check`: key parity OK.
- `npm test`: 256 tests passed across 39 files (the "Message key parity failed" line is the intentional negative fixture in `tests/unit/i18n`).
- `npm run format:check`: my files pass; 4 pre-existing unformatted files unrelated to this change.
- `npm run typecheck` / `npm run build`: fail on pre-existing type errors in `pos-route-guard.tsx` and `bill-realtime.test.tsx` (confirmed pre-existing via `git stash`, unrelated to this item).

**Left unverified:** real-device safe-area checks, human screenshot review, fresh-clone run, live backend integration.
