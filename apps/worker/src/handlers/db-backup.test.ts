import { describe, expect, it } from "vitest";
import { expiredBackups, pgEnv } from "./db-backup";

describe("pgEnv", () => {
  it("decodes credentials and ignores Prisma-only parameters", () => {
    expect(pgEnv("postgresql://app:p%40ss%2Fword@db.internal/formline?schema=public&sslmode=require")).toEqual({
      PGHOST: "db.internal",
      PGPORT: "5432",
      PGUSER: "app",
      PGPASSWORD: "p@ss/word",
      PGDATABASE: "formline",
      PGCONNECT_TIMEOUT: "15",
      PGSSLMODE: "require",
    });
  });
});

describe("expiredBackups", () => {
  it("keeps 28 days", () => {
    const now = new Date("2027-01-31T04:00:00Z");
    const backup = (iso: string) => ({ key: iso, size: 1, createdAt: new Date(iso) });
    const kept = [backup("2027-01-31T04:00:05Z"), backup("2027-01-03T04:00:05Z")];
    const old = [backup("2027-01-03T03:59:59Z"), backup("2026-12-01T04:00:00Z")];
    expect(expiredBackups([...kept, ...old], now)).toEqual(old.map((b) => b.key));
  });
});
