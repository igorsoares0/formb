import "server-only";
import { z } from "zod";
import { db, type BillingInterval, type Plan, type SubscriptionStatus } from "@formline/db";
import { verifyWorkspaceRef } from "./workspace-ref";

/** Events that are not about subscriptions only need this much. */
const envelopeSchema = z.object({ event_id: z.string().min(1), event_type: z.string().min(1) });

const time = z.coerce.date();

/** The subset of a Paddle subscription event the app relies on (snake_case, as sent). */
const subscriptionEventSchema = envelopeSchema.extend({
  occurred_at: time,
  data: z.object({
    id: z.string().min(1),
    status: z.enum(["active", "trialing", "past_due", "paused", "canceled"]),
    customer_id: z.string().min(1),
    // Written by the browser at checkout: anything but a well-formed reference counts as none.
    custom_data: z.object({ workspaceId: z.string(), workspaceSignature: z.string() }).nullish().catch(null),
    items: z.array(z.object({ price: z.object({ id: z.string(), billing_cycle: z.object({ interval: z.string() }).nullish() }).nullish() })),
    current_billing_period: z.object({ ends_at: time }).nullish(),
    next_billed_at: time.nullish(),
    scheduled_change: z.object({ action: z.string(), effective_at: time }).nullish(),
    canceled_at: time.nullish(),
  }),
});

const STATUS = {
  active: "ACTIVE",
  trialing: "TRIALING",
  past_due: "PAST_DUE",
  paused: "PAUSED",
  canceled: "CANCELED",
} as const satisfies Record<string, SubscriptionStatus>;

/** Pro while the subscription is paid, in trial, or being retried after a failed payment. */
export function planFor(status: SubscriptionStatus): Plan {
  return status === "ACTIVE" || status === "TRIALING" || status === "PAST_DUE" ? "PRO" : "FREE";
}

export type ApplyResult = { applied: true; workspaceId: string; plan: Plan } | { applied: false; reason: string };

/**
 * Applies one Paddle event. The Subscription table is the only source of truth for the plan;
 * the workspace's cached plan is updated alongside. Duplicate and out-of-order events are ignored.
 */
export async function applyPaddleEvent(input: unknown): Promise<ApplyResult> {
  const envelope = envelopeSchema.safeParse(input);
  if (!envelope.success) return { applied: false, reason: "invalid event" };
  if (!envelope.data.event_type.startsWith("subscription.")) return { applied: false, reason: "ignored event type" };
  const parsed = subscriptionEventSchema.safeParse(input);
  if (!parsed.success) return { applied: false, reason: "invalid event" };
  const event = parsed.data;

  const already = await db.paddleEvent.findUnique({ where: { id: event.event_id } });
  if (already) return { applied: false, reason: "duplicate" };

  const sub = event.data;
  const occurredAt = event.occurred_at;
  const existing = await db.subscription.findUnique({ where: { paddleSubscriptionId: sub.id } });
  // A known subscription never changes workspace; a new one needs the signature from our checkout.
  const workspaceId = existing?.workspaceId ?? (sub.custom_data && verifyWorkspaceRef(sub.custom_data) ? sub.custom_data.workspaceId : null);
  if (!workspaceId) return { applied: false, reason: "no verified workspace" };
  const workspace = await db.workspace.findUnique({ where: { id: workspaceId }, select: { id: true } });
  if (!workspace) return { applied: false, reason: "unknown workspace" };
  if (existing && existing.lastEventAt > occurredAt) {
    await db.paddleEvent.create({ data: { id: event.event_id, type: event.event_type } });
    return { applied: false, reason: "stale" };
  }

  const price = sub.items[0]?.price;
  const status = STATUS[sub.status];
  const plan = planFor(status);
  const interval: BillingInterval = price?.billing_cycle?.interval === "year" ? "YEAR" : "MONTH";
  const data = {
    paddleSubscriptionId: sub.id,
    paddleCustomerId: sub.customer_id,
    priceId: price?.id ?? existing?.priceId ?? "",
    plan,
    interval,
    status,
    currentPeriodEnd: sub.current_billing_period?.ends_at ?? sub.scheduled_change?.effective_at ?? sub.next_billed_at ?? sub.canceled_at ?? occurredAt,
    cancelAtPeriodEnd: sub.scheduled_change?.action === "cancel",
    lastEventAt: occurredAt,
  };

  await db.$transaction([
    // One subscription per workspace: a new one (after a cancellation) replaces the old row.
    db.subscription.upsert({ where: { workspaceId }, create: { workspaceId, ...data }, update: data }),
    db.workspace.update({ where: { id: workspaceId }, data: { plan } }),
    db.paddleEvent.create({ data: { id: event.event_id, type: event.event_type } }),
  ]);
  return { applied: true, workspaceId, plan };
}
