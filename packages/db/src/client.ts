import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/client";

function createClient(): PrismaClient {
  const connectionString = process.env["DATABASE_URL"];
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

// One client (and connection pool) per process; dev hot reload would otherwise leak pools.
const globalForPrisma = globalThis as unknown as { formlinePrisma?: PrismaClient };

/**
 * Unscoped client. Use it only for code that is not acting for a signed-in member:
 * auth, public respondent routes, webhooks and background jobs. Everything acting
 * for a member must go through `forWorkspace()`.
 */
export const db: PrismaClient = globalForPrisma.formlinePrisma ?? createClient();
if (process.env["NODE_ENV"] !== "production") globalForPrisma.formlinePrisma = db;
