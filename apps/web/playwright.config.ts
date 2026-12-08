import os from "node:os";
import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;
const BASE_URL = `http://localhost:${PORT}`;
const TEST_DB = process.env.DATABASE_URL_TEST ?? "postgresql://formline:formline@localhost:5436/formline_test";
export const OUTBOX = path.join(os.tmpdir(), "formline-e2e-outbox");

const SERVER_ENV = {
  DATABASE_URL: TEST_DB,
  APP_URL: BASE_URL,
  PUBLIC_FORMS_HOST: `forms.localhost:${PORT}`,
  PUBLIC_FORMS_URL: `http://forms.localhost:${PORT}`,
  FORMLINE_DEV_TOOLS: "1",
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: "",
  TURNSTILE_SECRET_KEY: "",
  RESEND_API_KEY: "",
  OUTBOX_DIR: OUTBOX,
  STORAGE_PRIVATE_BUCKET: "formline-private-test",
  STORAGE_PUBLIC_BUCKET: "formline-public-test",
  STORAGE_PUBLIC_URL: "http://localhost:9100/formline-public-test",
  WEBHOOK_ALLOW_PRIVATE: "1",
  // Billing: webhooks are signed by the tests with this secret; checkout never opens in tests.
  PADDLE_WEBHOOK_SECRET: "pdl_ntfset_e2e_secret",
  PADDLE_API_KEY: "",
  NEXT_PUBLIC_PADDLE_CLIENT_TOKEN: "test_e2e_client_token",
  NEXT_PUBLIC_PADDLE_ENVIRONMENT: "sandbox",
  PADDLE_PRICE_MONTHLY: "pri_e2e_monthly",
  PADDLE_PRICE_YEARLY: "pri_e2e_yearly",
  PADDLE_PRICE_FOUNDER: "pri_e2e_founder",
  ADMIN_EMAILS: "reviewer@e2e.example",
  // Tests never call the real model.
  AI_PROVIDER: "fake",
  ANTHROPIC_API_KEY: "",
};

/** End-to-end tests run against a production build plus the worker, on the test database and buckets. */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: `pnpm build && PORT=${PORT} HOSTNAME=0.0.0.0 pnpm start`,
      url: `${BASE_URL}/login`,
      timeout: 240_000,
      reuseExistingServer: !process.env.CI,
      env: SERVER_ENV,
    },
    {
      command: "pnpm --filter @formline/worker start",
      // The worker has no port; wait for its start-up line instead.
      wait: { stdout: /Formline worker started/ },
      timeout: 60_000,
      reuseExistingServer: !process.env.CI,
      env: SERVER_ENV,
    },
  ],
});
