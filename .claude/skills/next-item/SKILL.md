---
name: next-item
description: Find and carry out the next open PLAN.md item from audit to commit. Use when the user says "continue", "next item", "sıradaki madde", "devam et", or names a PLAN item such as 17.2.
---

# Work on one PLAN.md item

1. **Find it.** Search `PLAN.md` for `^\s*- \[ \]`. Take the item the user named, otherwise the first one
   that is not `(human)`, postponed or blocked. Read only that item and the introduction of its phase.
2. **Check the blockers.** A named `Dnn` must exist in `docs/DECISIONS.md`. For a backend dependency,
   search the item number in `../POSBackend/PLAN.md`, and compare the commit in
   `docs/openapi.README.md` with `git -C ../POSBackend log -1 --format=%h`.
3. **Audit.** Use the code map in `AGENTS.md`. List what already exists and what is missing.
4. **State the plan** in a few lines: files, tests, viewports. Ask only if a decision is missing.
5. **Build with tests.** For API work follow the `add-endpoint` skill. Run single test files while working.
6. **Prove one new test can fail:** break the code, see it fail, restore it.
7. **Verify** with the `verify` skill.
8. **Close.** Tick the item, add a note of at most about 10 lines in the `AGENTS.md` report format, update
   the parity and coverage docs if backend coverage changed, stage files by name, review
   `git diff --cached`, commit. Then stop; do not start another item.
