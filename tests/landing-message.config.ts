import path from "node:path";
import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: ".", testMatch: "landing-message.spec.ts", timeout: 60000,
  workers: 1,
  use: { channel: "chrome", baseURL: "http://localhost:8891", serviceWorkers: "block", launchOptions: { args: ["--disable-features=LocalNetworkAccessChecks"] } },
  webServer: { cwd: path.resolve(__dirname, ".."), command: "pnpm --config.verifyDepsBeforeRun=false exec next dev --webpack --port 8891", env: { LANDING_MESSAGE_OFFLINE_TEST: "1", NEXT_PUBLIC_POSTHOG_KEY: "phc_OFFLINE_BROWSER_FIXTURE", NEXT_PUBLIC_POSTHOG_HOST: "https://posthog.offline.invalid" }, url: "http://localhost:8891", timeout: 300000, reuseExistingServer: false },
});
