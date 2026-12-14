/*
 * Guards the CI contract from PLAN.md item 0.5. The workflow is the single
 * merge gate for this repo, so a missing check or trigger must fail the unit
 * suite instead of being discovered only after a bad merge.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, test } from "vitest";

const workflowPath = resolve(process.cwd(), ".github/workflows/ci.yml");
const workflow = readFileSync(workflowPath, "utf8");
const runCommands = [...workflow.matchAll(/^\s+run:\s*(.+)$/gm)].map((match) =>
  match[1].trim(),
);

describe("CI workflow", () => {
  test("runs for every push and pull request with minimal token permissions", () => {
    expect(workflow).toMatch(/^on:\s*$/m);
    expect(workflow).toMatch(/^ {2}push:\s*$/m);
    expect(workflow).toMatch(/^ {2}pull_request:\s*$/m);
    expect(workflow).toContain("contents: read");
  });

  test("sets up the pinned Node version and caches npm", () => {
    expect(workflow).toContain("actions/checkout@v7");
    expect(workflow).toContain("actions/setup-node@v7");
    expect(workflow).toContain("node-version-file: .nvmrc");
    expect(workflow).toContain("cache: npm");
  });

  test("runs every required check in the expected order", () => {
    expect(runCommands).toEqual([
      "npm ci",
      "npm run lint -- --max-warnings=0",
      "npm run format:check",
      "npm run typecheck",
      "npm test",
      "npm run i18n:check",
      "npm run build",
      "npx playwright install --with-deps chromium",
      "npm run test:e2e",
    ]);
  });

  test("runs browser e2e after build", () => {
    expect(workflow).toContain("npm run test:e2e");
    expect(workflow).toMatch(/playwright/i);
  });
});
