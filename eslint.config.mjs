/*
 * ESLint flat config: Next.js recommended rules plus generated-file ignores.
 * The Vitest artifact directory is ignored so lint never reads test output.
 */
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Test artifacts are generated and must not be linted.
    ".vitest/**",
    "playwright-report/**",
    "test-results/**",
  ]),
]);

export default eslintConfig;
