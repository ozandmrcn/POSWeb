/*
 * End-to-end tests for the dependency-free key parity script. Fixtures prove
 * that a missing key really exits non-zero, and the real message directory is
 * checked so committed translations cannot silently drift.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

const scriptPath = fileURLToPath(
  new URL("../../../scripts/check-i18n.mjs", import.meta.url),
);

type CheckResult = {
  ok: boolean;
  output: string;
};

function outputText(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }

  return Buffer.isBuffer(value) ? value.toString("utf8") : "";
}

function runCheck(directory: string): CheckResult {
  try {
    return {
      ok: true,
      output: execFileSync(process.execPath, [scriptPath, directory], {
        encoding: "utf8",
      }),
    };
  } catch (error: unknown) {
    if (!(error instanceof Error)) {
      throw error;
    }

    const failure = error as Error & {
      stdout?: unknown;
      stderr?: unknown;
    };

    return {
      ok: false,
      output: `${outputText(failure.stdout)}${outputText(failure.stderr)}`,
    };
  }
}

function writeFixture(
  en: Record<string, unknown>,
  tr: Record<string, unknown>,
): string {
  const directory = mkdtempSync(join(tmpdir(), "posweb-i18n-"));
  writeFileSync(join(directory, "en.json"), JSON.stringify(en));
  writeFileSync(join(directory, "tr.json"), JSON.stringify(tr));
  return directory;
}

describe("i18n:check", () => {
  test("passes when both locale files have the same keys", () => {
    const result = runCheck(resolve(process.cwd(), "messages"));
    expect(result.ok).toBe(true);
    expect(result.output).toContain("Key parity OK");
  });

  test("fails and names the missing key", () => {
    const directory = writeFixture(
      { HomePage: { title: "Title", description: "Description" } },
      { HomePage: { title: "Başlık" } },
    );

    try {
      const result = runCheck(directory);
      expect(result.ok).toBe(false);
      expect(result.output).toContain("tr: missing HomePage.description");
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
