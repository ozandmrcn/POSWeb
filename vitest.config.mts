/*
 * Vitest config: unit tests run in Node so no DOM emulator is needed. The @
 * alias mirrors tsconfig.json and next-intl is inlined because its navigation
 * helpers intentionally import Next.js modules without explicit extensions.
 * A DOM environment and React plugin stay absent until approved (PLAN 0.3).
 */
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["tests/unit/**/*.test.{ts,tsx}"],
    clearMocks: true,
    server: {
      deps: {
        inline: ["next-intl"],
      },
    },
  },
});
