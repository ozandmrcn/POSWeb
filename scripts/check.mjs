/*
 * Local pre-commit gate: the same checks as CI, run at the same time.
 *
 * The checks do not depend on each other, so running them in parallel takes
 * about as long as the slowest one. Only failing output is printed, which keeps
 * the result short. The build runs last and alone, because `next build`
 * rewrites `.next/types` while the type check reads it.
 *
 * Tools are started through Node instead of `npm run`, so this also works in
 * shells where the npm launcher is broken. Keep the list in step with
 * `.github/workflows/ci.yml`.
 *
 * Usage: node scripts/check.mjs [--build]
 */
import { spawn } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHECKS = [
  ["lint", "node_modules/eslint/bin/eslint.js", "--max-warnings=0"],
  ["format:check", "node_modules/prettier/bin/prettier.cjs", ".", "--check"],
  ["typecheck", "node_modules/typescript/bin/tsc", "--noEmit"],
  ["i18n:check", "scripts/check-i18n.mjs"],
  ["test", "node_modules/vitest/vitest.mjs", "run"],
];
const BUILD = ["build", "node_modules/next/dist/bin/next", "build"];
const TAIL_LINES = 80;

const unknown = process.argv.slice(2).filter((arg) => arg !== "--build");
if (unknown.length > 0) {
  console.error(`Unknown argument: ${unknown.join(" ")}. Only --build exists.`);
  process.exit(2);
}

const logDirectory = mkdtempSync(join(tmpdir(), "posweb-check-"));

function run([name, ...args]) {
  const startedAt = Date.now();
  return new Promise((resolve) => {
    const child = spawn(process.execPath, args, {
      stdio: ["ignore", "pipe", "pipe"],
    });
    const chunks = [];
    child.stdout.on("data", (chunk) => chunks.push(chunk));
    child.stderr.on("data", (chunk) => chunks.push(chunk));
    child.on("error", (error) => chunks.push(Buffer.from(String(error))));
    child.on("close", (code) => {
      const output = Buffer.concat(chunks).toString("utf8");
      const seconds = Math.round((Date.now() - startedAt) / 1000);
      const passed = code === 0;
      console.log(`${passed ? "PASS" : "FAIL"} ${name} (${seconds}s)`);
      const totals = output.match(/^\s*(Test Files|Tests)\s+.*$/gm);
      if (totals) console.log(totals.join("\n"));
      if (!passed) {
        const logFile = join(logDirectory, `${name.replace(":", "-")}.log`);
        writeFileSync(logFile, output);
        console.log(output.trimEnd().split("\n").slice(-TAIL_LINES).join("\n"));
        console.log(`Full output: ${logFile}`);
      }
      resolve(passed);
    });
  });
}

const results = await Promise.all(CHECKS.map(run));
let passed = results.every(Boolean);

if (process.argv.includes("--build")) {
  if (passed) passed = await run(BUILD);
  else console.log("SKIP build (fix the failures above first)");
}

process.exit(passed ? 0 : 1);
