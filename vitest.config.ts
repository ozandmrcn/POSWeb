/*
 * Vitest config: unit tests run in Node so the first sample test needs no DOM
 * emulator. The @ alias mirrors tsconfig.json for future tests, and the include
 * pattern keeps test discovery limited to the unit-test folder. A DOM
 * environment and React plugin are deliberately absent until their extra
 * dependencies are approved (see PLAN.md item 0.3).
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
  },
});
