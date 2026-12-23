/*
 * Claude Code PostToolUse hook: formats the file that was just edited, so
 * `format:check` does not fail at the end of a task. Prettier's own ignore file
 * still applies, which keeps AGENTS.md, PLAN.md and DECISIONS.md untouched.
 *
 * The hook always exits 0: a syntax error in the middle of a multi-step edit
 * must not interrupt the work, and `npm run check` reports it later.
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, isAbsolute, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

let input = "";
for await (const chunk of process.stdin) input += chunk;

let file;
try {
  file = JSON.parse(input).tool_input?.file_path;
} catch {
  // Unexpected input is not worth interrupting an edit for.
}

if (file && existsSync(file)) {
  const path = relative(root, resolve(root, file));
  // Files outside the repository, such as scratch files, are left alone.
  if (!path.startsWith("..") && !isAbsolute(path)) {
    spawnSync(
      process.execPath,
      [
        "node_modules/prettier/bin/prettier.cjs",
        "--write",
        "--ignore-unknown",
        "--log-level=silent",
        path,
      ],
      { cwd: root, stdio: "ignore" },
    );
  }
}
