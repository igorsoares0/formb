import { enforceEnv } from "@formline/config";
import { QUEUES, getBoss, type AbuseScanJob, type ResponseJob, type WebhookJob } from "@formline/jobs";
import { isBackupConfigured } from "@formline/storage/backups";
import { scanForm, scanTraffic } from "./handlers/abuse-scan";
import { closeScheduledForms, purgeDeleted } from "./handlers/maintenance";
import { notifyOwner } from "./handlers/notify-owner";
import { respondentConfirmation } from "./handlers/respondent-confirmation";
import { backupDatabase } from "./handlers/db-backup";
import { deliverWebhook } from "./handlers/webhook-deliver";
import { startHeartbeat } from "./heartbeat";

/**
 * The worker: consumes the pg-boss queues kept in Postgres. Runs next to the web app
 * (same code base, second process), as in the spec's architecture.
 */
/** Logs a failed job before pg-boss records it for retry, so failures are never silent. */
function logged<T>(queue: string, handler: (jobs: T) => Promise<void>) {
  return async (jobs: T) => {
    try {
      await handler(jobs);
    } catch (error) {
      console.error(`[${queue}] job failed`, error);
      throw error;
    }
  };
}

async function main() {
  enforceEnv("worker");
  const boss = await getBoss();

  await boss.work<ResponseJob>(QUEUES.notifyOwner, logged(QUEUES.notifyOwner, async (jobs) => {
    for (const job of jobs) await notifyOwner(job.data.responseId);
  }));
  await boss.work<ResponseJob>(QUEUES.respondentConfirmation, logged(QUEUES.respondentConfirmation, async (jobs) => {
    for (const job of jobs) await respondentConfirmation(job.data.responseId);
  }));
  await boss.work<WebhookJob>(QUEUES.webhookDeliver, { batchSize: 5 }, logged(QUEUES.webhookDeliver, async (jobs) => {
    await Promise.all(jobs.map((job) => deliverWebhook(job.data.deliveryId)));
  }));
  await boss.work(QUEUES.closeScheduledForms, logged(QUEUES.closeScheduledForms, async () => {
    const closed = await closeScheduledForms();
    if (closed > 0) console.info(`[close-scheduled-forms] closed ${closed} form(s)`);
  }));
  await boss.work(QUEUES.purgeDeleted, logged(QUEUES.purgeDeleted, async () => {
    const purged = await purgeDeleted();
    if (purged.forms + purged.workspaces + purged.users > 0) console.info("[purge-deleted]", purged);
  }));

  await boss.work<AbuseScanJob>(QUEUES.abuseScan, logged(QUEUES.abuseScan, async (jobs) => {
    for (const job of jobs) {
      if (job.data?.formId) {
        const flags = await scanForm(job.data.formId);
        if (flags.length > 0) console.info(`[abuse-scan] flagged form ${job.data.formId}:`, flags);
      } else {
        const flagged = await scanTraffic();
        if (flagged > 0) console.info(`[abuse-scan] traffic checks flagged ${flagged} form(s)`);
      }
    }
  }));

  await boss.work(QUEUES.dbBackup, logged(QUEUES.dbBackup, async () => {
    const { backup, removed } = await backupDatabase(process.env["DATABASE_URL"]!);
    console.info(`[db-backup] saved ${backup.key} (${backup.size} bytes), removed ${removed} old backup(s)`);
  }));

  await boss.schedule(QUEUES.closeScheduledForms, "*/5 * * * *");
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
