import { existsSync } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

// Environment lives in the monorepo root .env (shared with Prisma and scripts).
// Next only reads .env files from apps/web, so load the root one first; real env vars win.
const rootEnv = path.join(import.meta.dirname, "../../.env");
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  // The public forms host (forms.localhost in development) loads dev assets from this server.
  allowedDevOrigins: ["forms.localhost", "*.localhost"],
  partialPrefetching: true,
  // Self-hosted on a single VPS (Coolify); see docs/spec.
  output: "standalone",
  // The monorepo root, so the standalone build traces workspace packages.
  outputFileTracingRoot: path.join(import.meta.dirname, "../.."),
  // Prisma's generated client and driver adapter must stay as Node modules.
  serverExternalPackages: ["@prisma/client", "@prisma/adapter-pg", "pg", "pg-boss", "@aws-sdk/client-s3", "@aws-sdk/s3-request-presigner"],
  turbopack: {
    root: path.join(import.meta.dirname, "../.."),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
