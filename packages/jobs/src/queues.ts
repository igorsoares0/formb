/** Queue names and payloads shared by the web app (producer) and the worker (consumer). */
export const QUEUES = {
  notifyOwner: "notify-owner",
  respondentConfirmation: "respondent-confirmation",
  webhookDeliver: "webhook-deliver",
  closeScheduledForms: "close-scheduled-forms",
  purgeDeleted: "purge-deleted",
  cleanUploads: "clean-uploads",
  abuseScan: "abuse-scan",
  dbBackup: "db-backup",
} as const;

export type QueueName = (typeof QUEUES)[keyof typeof QUEUES];

export interface ResponseJob {
  responseId: string;
}

export interface WebhookJob {
  deliveryId: string;
}

/** With a formId: check that form's content (on publish). Without: hourly traffic checks. */
export interface AbuseScanJob {
  formId?: string;
}

/** Retry policy per queue (spec, "Jobs"). Webhooks schedule their own retries; see WEBHOOK_RETRY_DELAYS. */
export const QUEUE_OPTIONS: Record<QueueName, { retryLimit: number; retryDelay?: number; retryBackoff?: boolean; expireInSeconds?: number }> = {
  "notify-owner": { retryLimit: 3, retryDelay: 30, retryBackoff: true },
  "respondent-confirmation": { retryLimit: 3, retryDelay: 30, retryBackoff: true },
  "webhook-deliver": { retryLimit: 0 },
  "close-scheduled-forms": { retryLimit: 0 },
  "purge-deleted": { retryLimit: 1 },
  "clean-uploads": { retryLimit: 0 },
  "abuse-scan": { retryLimit: 1 },
  "db-backup": { retryLimit: 2, retryDelay: 600, expireInSeconds: 3600 },
};

/** Delays before attempts 2–5 of a webhook delivery: 1 min, 5 min, 30 min, 2 h (then a 12 h final try). */
export const WEBHOOK_RETRY_DELAYS_SECONDS = [60, 300, 1800, 7200, 43200] as const;
export const WEBHOOK_MAX_ATTEMPTS = 5;
