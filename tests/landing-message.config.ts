import path from "node:path";
import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: ".", testMatch: "landing-message.spec.ts", timeout: 60000,
  use: { channel: "chrome", baseURL: "http://localhost:8891" },
  webServer: { cwd: path.resolve(__dirname, ".."), command: "pnpm --config.verifyDepsBeforeRun=false exec next dev --webpack --port 8891", url: "http://localhost:8891", timeout: 300000, reuseExistingServer: false },
});
