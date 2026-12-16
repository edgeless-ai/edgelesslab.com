import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // Mirror tsconfig `paths` so component tests can import `@/...` modules.
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    // Only unit tests under src/. Playwright specs live in tests/ and must
    // never be picked up by vitest (they import @playwright/test).
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});

