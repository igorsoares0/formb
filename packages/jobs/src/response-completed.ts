import type { PrismaClient } from "@formline/db";
import { enqueue } from "./boss";
import { QUEUES } from "./queues";

/**
 * Fans out the follow-up work for a completed response: owner notification, respondent
 * confirmation and the webhook delivery. Singleton keys make a duplicate call harmless.
 */
export async function onResponseCompleted(db: PrismaClient, responseId: string): Promise<void> {
  const response = await db.response.findUnique({
    where: { id: responseId },
    select: { form: { select: { workspaceId: true, notifyOwner: true, confirmRespondent: true, webhook: { select: { id: true, active: true } } } } },
  });
  if (!response) return;
  const { form } = response;
  const { workspaceId } = form;
  const jobs: Promise<unknown>[] = [];
  if (form.notifyOwner) jobs.push(enqueue(QUEUES.notifyOwner, { responseId }, { workspaceId, singletonKey: `notify-owner:${responseId}` }));
  if (form.confirmRespondent) jobs.push(enqueue(QUEUES.respondentConfirmation, { responseId }, { workspaceId, singletonKey: `confirm:${responseId}` }));
  if (form.webhook?.active) {
    const delivery = await db.webhookDelivery.create({ data: { webhookId: form.webhook.id, responseId } });
    jobs.push(enqueue(QUEUES.webhookDeliver, { deliveryId: delivery.id }, { workspaceId, singletonKey: `webhook:${delivery.id}:1` }));
  }
  await Promise.all(jobs);
}
