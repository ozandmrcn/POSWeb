---
name: verify
description: Run this project's checks quickly and correctly before a commit or when asked whether everything passes. Covers lint, types, unit tests, build, isolated Playwright e2e and the viewport check for UI changes.
---

# Verify a change

1. Code changed: `npm run check -- --build`. In Git Bash use `node scripts/check.mjs --build`.
2. UI changed: `npm run e2e -- <related specs>` first, then the full `npm run e2e` in the background.
   Do not run it at the same time as step 1, because both write `.next`.
3. UI changed: look at the screen at the mandatory viewports in `AGENTS.md`, in both locales and both
   themes. Playwright covers only 320x568, 768x1024, 1024x768 and 1280x800.
4. A failure: read the output and find the cause. Run a suspected flaky spec alone with `--workers=1`
   before calling it flaky. Never skip or weaken a test.
5. Report the counts, the viewports that really ran and what was not verified. Checks against MSW or the
   mock backend are not live verification.

Never stop a server you did not start. Port 3001 is usually the owner's dev server.
