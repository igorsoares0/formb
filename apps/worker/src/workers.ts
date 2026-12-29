import { QUEUES, type AbuseScanJob, type Job, type JobResult, type PgBoss, type ResponseJob, type WebhookJob } from "@formline/jobs";
import { scanForm, scanTraffic } from "./handlers/abuse-scan";
import { backupDatabase } from "./handlers/db-backup";
import { closeScheduledForms, purgeDeleted } from "./handlers/maintenance";
import { notifyOwner } from "./handlers/notify-owner";
import { respondentConfirmation } from "./handlers/respondent-confirmation";
import { purgeUnfinishedResponses } from "./handlers/unfinished";
import { cleanUploads } from "./handlers/uploads";
import { deliverWebhook } from "./handlers/webhook-deliver";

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

/**
 * For batches: each job succeeds or is retried on its own, so one failure does not repeat the
 * others. `run` decides whether the jobs go one after another or together.
 */
function settled<T>(queue: string, run: "in turn" | "together", handler: (data: T) => Promise<void>) {
  const settle = async (job: Job<T>): Promise<JobResult> => {
    try {
      await handler(job.data);
      return { id: job.id, status: "completed" };
    } catch (error) {
      console.error(`[${queue}] job failed`, error);
      return { id: job.id, status: "failed", output: { message: error instanceof Error ? error.message : String(error) } };
    }
  };
  return async (jobs: Job<T>[]) => {
    if (run === "together") return Promise.all(jobs.map(settle));
    const results: JobResult[] = [];
    for (const job of jobs) results.push(await settle(job));
    return results;
  };
}

/** Without the burst option pg-boss waits 2 seconds after every batch, however long the queue is. */
const BATCHES = { batchSize: 10, burstWhenBatchFull: true, perJobResults: true } as const;

/**
 * Webhooks wait for other people's servers, up to 10 seconds each. No workspace may have more
 * than two deliveries running at once, so slow endpoints delay only their own workspace.
 */
const WEBHOOKS = { ...BATCHES, batchSize: 2, localConcurrency: 8, groupConcurrency: 2 } as const;

/** Connects every queue to its handler. */
export async function registerWorkers(boss: PgBoss): Promise<void> {
  await boss.work(QUEUES.notifyOwner, BATCHES, settled<ResponseJob>(QUEUES.notifyOwner, "in turn", (job) => notifyOwner(job.responseId)));
  await boss.work(QUEUES.respondentConfirmation, BATCHES, settled<ResponseJob>(QUEUES.respondentConfirmation, "in turn", (job) => respondentConfirmation(job.responseId)));
  await boss.work(QUEUES.webhookDeliver, WEBHOOKS, settled<WebhookJob>(QUEUES.webhookDeliver, "together", (job) => deliverWebhook(job.deliveryId)));
  await boss.work(QUEUES.closeScheduledForms, logged(QUEUES.closeScheduledForms, async () => {
    const closed = await closeScheduledForms();
    if (closed > 0) console.info(`[close-scheduled-forms] closed ${closed} form(s)`);
  }));
  await boss.work(QUEUES.purgeDeleted, logged(QUEUES.purgeDeleted, async () => {
    const purged = { ...(await purgeDeleted()), unfinished: await purgeUnfinishedResponses() };
    if (purged.forms + purged.workspaces + purged.users + purged.unfinished > 0) console.info("[purge-deleted]", purged);
  }));

  await boss.work(QUEUES.cleanUploads, logged(QUEUES.cleanUploads, async () => {
    const { stored, missing, abandoned } = await cleanUploads();
    if (missing + abandoned > 0) console.info("[clean-uploads]", { stored, missing, abandoned });
  }));

  await boss.work(QUEUES.abuseScan, BATCHES, settled<AbuseScanJob>(QUEUES.abuseScan, "in turn", async (job) => {
    if (job?.formId) {
      const flags = await scanForm(job.formId);
      if (flags.length > 0) console.info(`[abuse-scan] flagged form ${job.formId}:`, flags);
    } else {
      const flagged = await scanTraffic();
      if (flagged > 0) console.info(`[abuse-scan] traffic checks flagged ${flagged} form(s)`);
    }
  }));

  await boss.work(QUEUES.dbBackup, logged(QUEUES.dbBackup, async () => {
    const { backup, removed } = await backupDatabase(process.env["DATABASE_URL"]!);
    console.info(`[db-backup] saved ${backup.key} (${backup.size} bytes), removed ${removed} old backup(s)`);
  }));
}
