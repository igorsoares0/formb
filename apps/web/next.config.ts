import { existsSync } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

// Environment lives in the monorepo root .env (shared with Prisma and scripts).
// Next only reads .env files from apps/web, so load the root one first; real env vars win.
const rootEnv = path.join(import.meta.dirname, "../../.env");
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const nextConfig: NextConfig = {
  // Always baked in, even when empty: otherwise the server would pick up a value at start-up
  // that the browser bundle never got, and the start-up check (instrumentation.ts) would miss it.
  env: {
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "",
    NEXT_PUBLIC_PADDLE_CLIENT_TOKEN: process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN ?? "",
    NEXT_PUBLIC_PADDLE_ENVIRONMENT: process.env.NEXT_PUBLIC_PADDLE_ENVIRONMENT ?? "",
  },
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
