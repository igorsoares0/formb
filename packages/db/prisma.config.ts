import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

// The Prisma CLI does not read .env files itself; load the monorepo root one when present.
const rootEnv = new URL("../../.env", import.meta.url);
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx --env-file-if-exists=../../.env src/seed.ts",
  },
  datasource: {
    // Fallback keeps `prisma generate` working before a .env exists (e.g. in CI).
    url: process.env["DATABASE_URL"] ?? "postgresql://formline:formline@localhost:5436/formline",
  },
});
