import { existsSync } from "node:fs";
import { defineConfig } from "vitest/config";

const rootEnv = new URL("../../.env", import.meta.url);
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

export default defineConfig({
  test: {
    // Same as packages/db: a dedicated database, and never a real outside service.
    env: {
      DATABASE_URL: process.env["DATABASE_URL_TEST"] ?? "postgresql://formline:formline@localhost:5436/formline_test",
      RESEND_API_KEY: "",
      STORAGE_PRIVATE_BUCKET: "formline-private-test",
      STORAGE_PUBLIC_BUCKET: "formline-public-test",
    },
    fileParallelism: false,
  },
});
