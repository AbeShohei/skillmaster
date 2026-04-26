import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["better-sqlite3", "chokidar"],
  experimental: {
    // instrumentation hook is enabled by default in Next 15, but explicit is fine
  },
};

export default nextConfig;
