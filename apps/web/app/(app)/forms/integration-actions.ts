"use server";

import { randomBytes } from "node:crypto";
import { db } from "@formline/db";
import { BlockedDestinationError, QUEUES, assertDeliverableUrl, enqueue } from "@formline/jobs";
import { revalidateTag } from "next/cache";
import { publicFormTag } from "@/lib/public-forms";
import { limits } from "@/lib/rate-limit";
import { requireMember } from "@/lib/session";
import type { ActionResult } from "./actions";

export interface NotificationSettings {
  notifyOwner: boolean;
  confirmRespondent: boolean;
}

export async function updateNotificationsAction(formId: string, input: NotificationSettings): Promise<ActionResult> {
  const member = await requireMember();
  if (input.confirmRespondent && member.workspace.plan !== "PRO") return { ok: false, error: "Respondent confirmations are part of Pro." };
  const updated = await member.db.form.updateMany({
    where: { id: formId, deletedAt: null },
    data: { notifyOwner: input.notifyOwner, confirmRespondent: input.confirmRespondent },
  });
  return updated.count === 1 ? { ok: true } : { ok: false, error: "Form not found." };
}

export interface WebhookView {
  url: string;
  active: boolean;
  secret: string;
  deliveries: {
    id: string;
    status: "PENDING" | "SUCCEEDED" | "FAILED";
    attempts: number;
    lastStatusCode: number | null;
    error: string | null;
    durationMs: number | null;
    test: boolean;
    createdAt: string;
    nextAttemptAt: string | null;
  }[];
}

const allowPrivate = () => process.env.WEBHOOK_ALLOW_PRIVATE === "1";
const newSecret = () => `whsec_${randomBytes(24).toString("base64url")}`;

export async function getWebhookAction(formId: string): Promise<WebhookView | null> {
  const member = await requireMember();
  const webhook = await member.db.webhook.findFirst({
    where: { formId },
    include: { deliveries: { orderBy: { createdAt: "desc" }, take: 20 } },
  });
  if (!webhook) return null;
  return {
    url: webhook.url,
    active: webhook.active,
    secret: webhook.secret,
    deliveries: webhook.deliveries.map((d) => ({
      id: d.id,
      status: d.status,
      attempts: d.attempts,
      lastStatusCode: d.lastStatusCode,
      error: d.error,
      durationMs: d.durationMs,
      test: d.test,
      createdAt: d.createdAt.toISOString(),
      nextAttemptAt: d.nextAttemptAt?.toISOString() ?? null,
    })),
  };
}

/** Creates or updates the form's webhook (one per form in the MVP). */
export async function saveWebhookAction(formId: string, input: { url: string; active: boolean }): Promise<ActionResult> {
  const member = await requireMember();
  const url = input.url.trim();
  try {
    await assertDeliverableUrl(url, allowPrivate());
  } catch (error) {
    return { ok: false, error: error instanceof BlockedDestinationError ? error.message : "We couldn't reach that host." };
  }
  const form = await member.db.form.findFirst({ where: { id: formId, deletedAt: null }, select: { id: true } });
  if (!form) return { ok: false, error: "Form not found." };
  // The scoped client checks the form belongs to the workspace before creating.
  const existing = await member.db.webhook.findFirst({ where: { formId } });
  if (existing) await member.db.webhook.update({ where: { id: existing.id }, data: { url, active: input.active } });
  else await member.db.webhook.create({ data: { formId, url, active: input.active, secret: newSecret() } });
  return { ok: true };
}

export async function rotateWebhookSecretAction(formId: string): Promise<ActionResult> {
  const member = await requireMember();
  const updated = await member.db.webhook.updateMany({ where: { formId }, data: { secret: newSecret() } });
  return updated.count === 1 ? { ok: true } : { ok: false, error: "Webhook not found." };
}

export async function deleteWebhookAction(formId: string): Promise<ActionResult> {
  const member = await requireMember();
  await member.db.webhook.deleteMany({ where: { formId } });
  return { ok: true };
}

/** Queues a delivery with sample answers so the receiver can be checked. */
export async function sendTestWebhookAction(formId: string): Promise<ActionResult> {
  const member = await requireMember();
  const webhook = await member.db.webhook.findFirst({ where: { formId } });
  if (!webhook) return { ok: false, error: "Save a webhook URL first." };
  if (!limits.testWebhooksPerWorkspace().hit(member.workspace.id)) return { ok: false, error: "Too many tests. Try again in a minute." };
  const delivery = await db.webhookDelivery.create({ data: { webhookId: webhook.id, test: true } });
  await enqueue(QUEUES.webhookDeliver, { deliveryId: delivery.id }, { workspaceId: member.workspace.id, singletonKey: `webhook:${delivery.id}:1` });
  return { ok: true };
}

/** Pro: hide or show the "Made with Formline" badge on a form's public page. */
export async function updateBadgeAction(formId: string, showBadge: boolean): Promise<ActionResult> {
  const member = await requireMember();
  if (!showBadge && member.workspace.plan !== "PRO") return { ok: false, error: "Removing the badge is part of Pro." };
  const form = await member.db.form.findFirst({ where: { id: formId, deletedAt: null }, select: { slug: true } });
  if (!form) return { ok: false, error: "Form not found." };
  await member.db.form.update({ where: { id: formId }, data: { showBadge } });
  revalidateTag(publicFormTag(form.slug), { expire: 0 });
  return { ok: true };
}
