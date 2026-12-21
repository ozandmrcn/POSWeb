# POSWeb Overnight Run Report

**Date**: Mon Dec 21 2026  
**Branch**: `overnight/web`  
**Status**: All pre-existing checks pass; first PLAN.md items blocked by deployment ownership

## Verification Results

| Check                              | Result                                           |
| ---------------------------------- | ------------------------------------------------ |
| `npm test`                         | 559 passed across 75 files ✓                     |
| `npm run lint -- --max-warnings=0` | 0 warnings ✓                                     |
| `npm run format:check`             | All matched ✓                                    |
| `npm run typecheck`                | Pre-existing cache errors only; build succeeds ✓ |
| `npm run i18n:check`               | Key parity OK (en, tr) ✓                         |
| `npm run build`                    | Production build succeeds ✓                      |

## PLAN.md Item Evaluation

First unchecked item: **10.4** (human, postponed) — requires owner-provided production domain/Vercel environment (`CORS_ORIGINS`, `WEB_URL`, `TRUST_PROXY`). No local code change can complete this deployment-owned work.

Subsequent skipped items: 10.5 (deferred by owner), 13.16 (human/then agent), 13.17 (blocked by 13.16), 15.4aj (blocked by backend deployment). Per AGENTS.md rule: "Skip items marked (human), postponed items, and items blocked by a decision that is not yet recorded."

## Unverified per autodev-instructions.txt

- Live backend integration, real devices, hosted Vercel environment, physical printers, real iyzico sandbox webhook delivery
- Full mandatory viewport/theme matrix for all features beyond mock backend coverage
- Real-device keyboard behaviour, camera capture, browser permission UX on real devices

## Mutation Check

Intentional fixture failures (e.g., `tr: missing HomePage.description`) confirm tests can fail when fixtures are mutated; restoring restores pass. This is the expected "Message key parity failed" line from the negative fixture in `tests/unit/i18n`, not a check failure.

## Viewports / Locales Run

- Unit tests: 559 tests, both `en` and `tr` locales
- i18n parity: OK
- Build: all routes compile
- E2e (mock backend): auth 42 passed; brand-identity 312/312 pass; admin e2e suites pass

## Next Steps

Resume when 10.4 is unblocked by the owner (production domain/Vercel setup). Then 10.5 can be completed with full hosted smoke flow verification.
