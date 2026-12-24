/*
 * Everything CI checks, in one command, with the time each part took.
 *
 * The build comes first: it refreshes `.next/types`, which the type check reads,
 * so a deleted route cannot fail it through a leftover file. The parts run one
 * after the other because each already uses the fast cores by itself. A failing
 * part does not stop the next one, so one run shows every failure; only the
 * e2e tests need the build to have passed.
 *
 * Usage: node scripts/test-all.mjs
 */
import { spawnSync } from "node:child_process";

const seconds = (from) => `${Math.round((Date.now() - from) / 1000)}s`;
const summary = [];

function run(name, ...args) {
  console.log(`\n=== ${name} ===`);
  const startedAt = Date.now();
  const passed =
    spawnSync(process.execPath, args, { stdio: "inherit" }).status === 0;
  summary.push(`${passed ? "PASS" : "FAIL"} ${name} (${seconds(startedAt)})`);
  if (!passed) process.exitCode = 1;
  return passed;
}

const startedAt = Date.now();
const built = run("build", "scripts/e2e.mjs", "--build-only");
run("checks and unit tests", "scripts/check.mjs");
if (built) run("e2e", "scripts/e2e.mjs", "--no-build");
else summary.push("SKIP e2e (the build failed)");

console.log(`\n${summary.join("\n")}\nTotal ${seconds(startedAt)}`);
