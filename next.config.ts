import type { NextConfig } from "next";
import bundleAnalyzer from "@next/bundle-analyzer";

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
  openAnalyzer: false,
});

const nextConfig: NextConfig = {
  // Only the offline Playwright production-origin proxy needs cross-origin HMR.
  ...(process.env.LANDING_MESSAGE_OFFLINE_TEST === "1" ? { allowedDevOrigins: ["edgelesslab.com"] } : {}),
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  turbopack: {
    root: process.cwd(),
    resolveAlias: {
      "node:fs": { browser: "./src/app/play/move-like-a-bug/browser-fs.ts" },
    },
  },
  experimental: {
    // Next 16.3 getNumberOfWorkers honors this explicit local override.
    // Do not change the runner's existing worker policy in CI.
    ...(!process.env.CI ? { cpus: 3 } : {}),
    optimizePackageImports: ["lucide-react", "@chenglou/pretext"],
  },
};

export default withBundleAnalyzer(nextConfig);
