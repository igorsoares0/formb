import { db } from "@formline/db";
import { formSchema, type Answers } from "@formline/form-core";
import {
  BlockedDestinationError,
  QUEUES,
  SIGNATURE_HEADER,
  WEBHOOK_MAX_ATTEMPTS,
  WEBHOOK_RETRY_DELAYS_SECONDS,
  buildWebhookPayload,
  enqueue,
  postToWebhook,
  sampleAnswers,
  signWebhook,
} from "@formline/jobs";

const TIMEOUT_MS = 10_000;

/**
 * Delivers one webhook attempt and records it. Failures are retried on the spec's schedule
 * (1 min, 5 min, 30 min, 2 h, 12 h) by enqueueing the next attempt; test sends try once.
 */
export async function deliverWebhook(deliveryId: string): Promise<void> {
  const delivery = await db.webhookDelivery.findUnique({
    where: { id: deliveryId },
    include: {
      webhook: { include: { form: { select: { id: true, workspaceId: true, draft: true, publishedVersion: { select: { schema: true } } } } } },
      response: { include: { version: { select: { schema: true } } } },
    },
  });
  if (!delivery || delivery.status !== "PENDING") return;
  const { webhook } = delivery;
  const attempt = delivery.attempts + 1;

  const fail = async (error: string, statusCode: number | null, durationMs: number | null, retry: boolean) => {
    const canRetry = retry && !delivery.test && attempt < WEBHOOK_MAX_ATTEMPTS;
    const delay = WEBHOOK_RETRY_DELAYS_SECONDS[attempt - 1] ?? 0;
    await db.webhookDelivery.update({
      where: { id: delivery.id },
      data: {
        attempts: attempt,
        lastStatusCode: statusCode,
        error: error.slice(0, 300),
        durationMs,
        status: canRetry ? "PENDING" : "FAILED",
        nextAttemptAt: canRetry ? new Date(Date.now() + delay * 1000) : null,
      },
    });
    if (canRetry) await enqueue(QUEUES.webhookDeliver, { deliveryId: delivery.id }, { workspaceId: webhook.form.workspaceId, startAfter: delay, singletonKey: `webhook:${delivery.id}:${attempt + 1}` });
  };

  if (!webhook.active && !delivery.test) return fail("Webhook is turned off", null, null, false);

  let payload;
  if (delivery.response) {
    const r = delivery.response;
    payload = buildWebhookPayload({
      form: formSchema.parse(r.version.schema),
      formId: webhook.form.id,
      responseId: r.id,
      submittedAt: r.completedAt ?? r.updatedAt,
      endingId: r.endingId,
      answers: r.answers as Answers,
      variables: r.variables as Record<string, number>,
      hidden: r.hidden as Record<string, string>,
    });
  } else {
    const form = formSchema.parse(webhook.form.publishedVersion?.schema ?? webhook.form.draft);
    payload = buildWebhookPayload({
      form,
      formId: webhook.form.id,
      responseId: "test_response",
      submittedAt: new Date(),
      endingId: form.endings[0]?.id ?? null,
      answers: sampleAnswers(form),
      variables: {},
      hidden: {},
      test: true,
    });
  }

  const body = JSON.stringify(payload);
  const started = Date.now();
  const allowPrivate = process.env["WEBHOOK_ALLOW_PRIVATE"] === "1";
  try {
    // Resolves, checks and pins the destination address in one step (SSRF and DNS rebinding safe).
    const res = await postToWebhook(
      webhook.url,
      {
        headers: {
          "content-type": "application/json",
          "user-agent": "Formline-Webhooks/1.0",
          [SIGNATURE_HEADER]: signWebhook(webhook.secret, body),
          "Formline-Event": payload.event,
          "Formline-Delivery": delivery.id,
        },
        body,
        timeoutMs: TIMEOUT_MS,
      },
      allowPrivate,
    );
    const durationMs = Date.now() - started;
    if (res.status >= 200 && res.status < 300) {
      await db.webhookDelivery.update({
        where: { id: delivery.id },
        data: { attempts: attempt, lastStatusCode: res.status, durationMs, status: "SUCCEEDED", error: null, nextAttemptAt: null },
      });
      return;
    }
    return fail(`HTTP ${res.status}`, res.status, durationMs, true);
  } catch (error) {
    if (error instanceof BlockedDestinationError) return fail(error.message, null, null, false);
    const timedOut = (error as Error).name === "TimeoutError";
    return fail(timedOut ? "Timed out after 10 s" : "Connection failed", null, Date.now() - started, true);
  }
}
