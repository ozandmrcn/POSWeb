/*
 * Isolated Playwright run: a production build against a fresh mock backend on
 * separate ports (web 3101, mock 3198).
 *
 * Why not plain `playwright test`: locally it reuses whatever listens on 3001.
 * If that is a dev server reading `.env`, the specs run against the real
 * backend. A production build also avoids timeouts from compiling routes.
 *
 * The build goes to `.next` with the mock address compiled in, so run
 * `npm run build` again before using `npm run start`. `npm run dev` keeps its
 * own output and is not affected.
 *
 * Usage: node scripts/e2e.mjs [--no-build | --build-only] [Playwright arguments]
 *   --no-build  reuse the last build made by this script, for example when only
 *               a spec changed; refused when `.next` holds a different build.
 *   --build-only  make that build and stop (used by scripts/test-all.mjs).
 */
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const MOCK_PORT = process.env.MOCK_BACKEND_PORT ?? "3198";
const BUILD_ID = ".next/BUILD_ID";
// Names the build made here, so --no-build cannot serve one that talks to the
// real backend.
const MARKER = ".next/e2e-build";

const args = process.argv.slice(2);
const skipBuild = args.includes("--no-build");
const buildOnly = args.includes("--build-only");
const playwrightArgs = args.filter((arg) => arg !== "--no-build");

const env = {
  ...process.env,
  E2E_ISOLATED: "1",
  E2E_PORT: process.env.E2E_PORT ?? "3101",
  MOCK_BACKEND_PORT: MOCK_PORT,
  NEXT_PUBLIC_API_URL: `http://localhost:${MOCK_PORT}`,
  // The HTML report otherwise starts a server after a failure and never exits.
  PLAYWRIGHT_HTML_OPEN: "never",
};

const signature = () => `${readFileSync(BUILD_ID, "utf8")} ${MOCK_PORT}`;

function run(commandArgs) {
  const result = spawnSync(process.execPath, commandArgs, {
    stdio: "inherit",
    env,
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

if (skipBuild) {
  const reusable =
    existsSync(BUILD_ID) &&
    existsSync(MARKER) &&
    readFileSync(MARKER, "utf8") === signature();
  if (!reusable) {
    console.error("No e2e build to reuse. Run again without --no-build.");
    process.exit(2);
  }
} else {
  run(["node_modules/next/dist/bin/next", "build"]);
  writeFileSync(MARKER, signature());
}
if (buildOnly) process.exit(0);

const hasReporter = playwrightArgs.some((arg) => arg.startsWith("--reporter"));
run([
  "node_modules/@playwright/test/cli.js",
  "test",
  ...(hasReporter ? [] : ["--reporter=dot,html"]),
  ...playwrightArgs,
]);
