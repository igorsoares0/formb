import { existsSync } from "node:fs";
import path from "node:path";
import { defineConfig } from "vitest/config";

const rootEnv = path.join(import.meta.dirname, "../../.env");
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname),
      // Next.js resolves this marker itself; outside of it the package throws on import.
      "server-only": path.resolve(import.meta.dirname, "test/server-only.ts"),
    },
  },
  test: {
    include: ["**/*.test.ts"],
    // Some tests make dozens of requests against a real database, which takes a while on a busy machine.
    testTimeout: 20_000,
    setupFiles: ["./test/setup.ts"],
    exclude: ["node_modules/**", "e2e/**", ".next/**"],
    // Same as packages/db: a dedicated database, and never a real outside service.
    env: {
      DATABASE_URL: process.env.DATABASE_URL_TEST ?? "postgresql://formline:formline@localhost:5436/formline_test",
      // Commits don't wait for the disk: only a database crash could tell, and it keeps slow disks from timing tests out.
      PGOPTIONS: "-c synchronous_commit=off",
      BETTER_AUTH_SECRET: "unit-test-auth-secret-0123456789abcdef",
      RESPONSE_SECRET: "unit-test-response-secret-0123456789ab",
      APP_URL: "http://localhost:3000",
      RESEND_API_KEY: "",
      TURNSTILE_SECRET_KEY: "",
      ANTHROPIC_API_KEY: "",
      AI_PROVIDER: "fake",
      PADDLE_API_KEY: "",
      PADDLE_WEBHOOK_SECRET: "pdl_ntfset_unit_secret",
      PADDLE_PRICE_MONTHLY: "pri_unit_monthly",
      PADDLE_PRICE_YEARLY: "pri_unit_yearly",
      STORAGE_PRIVATE_BUCKET: "formline-private-test",
      STORAGE_PUBLIC_BUCKET: "formline-public-test",
    },
  },
});
