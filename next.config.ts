import type { NextConfig } from "next";
import bundleAnalyzer from "@next/bundle-analyzer";

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
  openAnalyzer: false,
});

const nextConfig: NextConfig = {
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
    optimizePackageImports: ["lucide-react", "@chenglou/pretext"],
  },
};

export default withBundleAnalyzer(nextConfig);
