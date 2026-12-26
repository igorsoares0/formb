import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { deleteBackups, downloadBackup, listBackups, uploadBackup, type StoredBackup } from "@formline/storage/backups";

/**
 * Accounts are purged after 30 days and must be out of the backups within 60 (LEGAL.deletionDays
 * in the web app), so keep this at 28 at most.
 */
export const BACKUP_RETENTION_DAYS = 28;
const DAY_MS = 24 * 3600 * 1000;

/** Settings for pg_dump and pg_restore as environment variables, which keeps the password out of the process list. */
export function pgEnv(databaseUrl: string): Record<string, string> {
  const url = new URL(databaseUrl);
  const env: Record<string, string> = {
    PGHOST: url.searchParams.get("host") ?? url.hostname.replace(/^\[|\]$/g, ""),
    PGPORT: url.port || "5432",
    PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password),
    PGDATABASE: decodeURIComponent(url.pathname.slice(1)),
    PGCONNECT_TIMEOUT: "15",
  };
  const sslMode = url.searchParams.get("sslmode");
  if (sslMode) env["PGSSLMODE"] = sslMode;
  return env;
}

/** Backups past the retention period. */
export function expiredBackups(backups: StoredBackup[], now = new Date()): string[] {
  const cutoff = now.getTime() - BACKUP_RETENTION_DAYS * DAY_MS;
  return backups.filter((b) => b.createdAt.getTime() < cutoff).map((b) => b.key);
}

function run(command: string, args: string[], env: Record<string, string> = {}): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { env: { PATH: process.env["PATH"], ...env }, stdio: ["ignore", "ignore", "pipe"] });
    let stderr = "";
    child.stderr.on("data", (chunk: Buffer) => (stderr = (stderr + chunk).slice(-4000)));
    child.on("error", reject);
    child.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`${command} exited with ${code}: ${stderr.trim()}`))));
  });
}

async function withTempFile<T>(use: (file: string) => Promise<T>): Promise<T> {
  const dir = await mkdtemp(path.join(tmpdir(), "formline-backup-"));
  try {
    return await use(path.join(dir, "db.dump"));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** Dumps the database to storage, then removes backups past retention (only once the new one is safe). */
export async function backupDatabase(databaseUrl: string, now = new Date()): Promise<{ backup: StoredBackup; removed: number }> {
  return withTempFile(async (file) => {
    // The job queue is left out: restoring it would send old emails and webhooks again.
    await run("pg_dump", ["--format=custom", "--no-owner", "--no-privileges", "--exclude-schema=pgboss", `--file=${file}`], pgEnv(databaseUrl));
    await run("pg_restore", ["--list", file]);
    const backup = await uploadBackup(file, `formline-${now.toISOString().replace(/[:.]/g, "-")}.dump`);
    const expired = expiredBackups(await listBackups(), now);
    await deleteBackups(expired);
    return { backup, removed: expired.length };
  });
}

/** Restores into an empty database, all or nothing. It never drops anything, so a database in use makes it fail. */
export async function restoreDatabase(key: string, targetUrl: string): Promise<void> {
  await withTempFile(async (file) => {
    await downloadBackup(key, file);
    const env = pgEnv(targetUrl);
    await run("pg_restore", ["--no-owner", "--no-privileges", "--single-transaction", "--exit-on-error", `--dbname=${env["PGDATABASE"]}`, file], env);
  });
}
