import { existsSync } from "node:fs";
import { defineConfig } from "vitest/config";

const rootEnv = new URL("../../.env", import.meta.url);
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

export default defineConfig({
  test: {
    // Tests run against a dedicated database so they never touch development data.
    env: { DATABASE_URL: process.env["DATABASE_URL_TEST"] ?? "postgresql://formline:formline@localhost:5436/formline_test" },
    fileParallelism: false,
  },
});
