import { enforceEnv } from "@formline/config";
import { QUEUES, getBoss } from "@formline/jobs";
import { isBackupConfigured } from "@formline/storage/backups";
import { startHeartbeat } from "./heartbeat";
import { registerWorkers } from "./workers";

/**
 * The worker: consumes the pg-boss queues kept in Postgres. Runs next to the web app
 * (same code base, second process), as in the spec's architecture.
 */
async function main() {
  enforceEnv("worker");
  const boss = await getBoss();

  await registerWorkers(boss);

  await boss.schedule(QUEUES.closeScheduledForms, "*/5 * * * *");
  await boss.schedule(QUEUES.cleanUploads, "*/5 * * * *");
  await boss.schedule(QUEUES.abuseScan, "15 * * * *");
  await boss.schedule(QUEUES.purgeDeleted, "30 3 * * *");
  // After the purge, so that deleted data is not copied once more. Off on developer machines.
  if (isBackupConfigured()) await boss.schedule(QUEUES.dbBackup, "0 4 * * *");
  else await boss.unschedule(QUEUES.dbBackup);

  startHeartbeat();
  console.info("Formline worker started.");

  const shutdown = async (signal: string) => {
    console.info(`${signal} received, finishing current jobs…`);
    await boss.stop({ graceful: true, timeout: 20_000 });
    process.exit(0);
  };
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
