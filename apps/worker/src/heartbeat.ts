import { writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { db } from "@formline/db";

const FILE = path.join(tmpdir(), "formline-worker-alive");
const INTERVAL_MS = 30_000;

/** Touches a file while the database (which holds the queue) answers; the container health check reads its age. */
export function startHeartbeat(): void {
  const beat = async () => {
    try {
      await db.$queryRaw`SELECT 1`;
      await writeFile(FILE, new Date().toISOString());
    } catch (error) {
      console.error("[heartbeat] database check failed", error);
    }
  };
  void beat();
  setInterval(() => void beat(), INTERVAL_MS).unref();
}
