/*
 * CI-style message parity check. It compares the flattened key sets of the two
 * committed locale files so a missing translation fails the build without
 * needing a runtime framework or a third-party dependency.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const LOCALES = ["en", "tr"];

function flattenMessages(value, prefix = "", collected = []) {
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    for (const key of Object.keys(value).sort()) {
      flattenMessages(value[key], prefix ? `${prefix}.${key}` : key, collected);
    }
    return collected;
  }

  collected.push(prefix);
  return collected;
}

function readKeys(directory, locale) {
  const contents = readFileSync(join(directory, `${locale}.json`), "utf8");
  return flattenMessages(JSON.parse(contents));
}

export function compareLocaleKeys(directory) {
  const referenceKeys = readKeys(directory, LOCALES[0]);
  const referenceSet = new Set(referenceKeys);
  const problems = [];

  for (const locale of LOCALES.slice(1)) {
    const keys = readKeys(directory, locale);
    const keySet = new Set(keys);

    for (const key of referenceKeys) {
      if (!keySet.has(key)) {
        problems.push(`${locale}: missing ${key}`);
      }
    }

    for (const key of keys) {
      if (!referenceSet.has(key)) {
        problems.push(`${locale}: extra ${key}`);
      }
    }
  }

  return problems;
}

function main() {
  const directory = process.argv[2] ?? "messages";
  const problems = compareLocaleKeys(directory);

  if (problems.length > 0) {
    console.error(`Message key parity failed:\n${problems.join("\n")}`);
    process.exitCode = 1;
    return;
  }

  console.log(`Key parity OK (${LOCALES.join(", ")})`);
}

const entry = process.argv[1];
if (entry && import.meta.url === pathToFileURL(entry).href) {
  main();
}
