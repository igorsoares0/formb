import "server-only";
import { z } from "zod";
import { db, type BillingInterval, type Plan, type Subscription, type SubscriptionStatus } from "@formline/db";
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
    created_at: time,
  }),
});

type SubscriptionEvent = z.infer<typeof subscriptionEventSchema>;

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

  const sub = event.data;
  const known = await db.subscription.findUnique({ where: { paddleSubscriptionId: sub.id }, select: { workspaceId: true } });
  // A known subscription never changes workspace; a new one needs the signature from our checkout.
  const workspaceId = known?.workspaceId ?? (sub.custom_data && verifyWorkspaceRef(sub.custom_data) ? sub.custom_data.workspaceId : null);
  if (!workspaceId) return { applied: false, reason: "no verified workspace" };

  return db.$transaction(async (tx) => {
    // One event at a time per workspace, so the checks below still hold when the rows are written.
    const locked = await tx.$queryRaw<unknown[]>`SELECT 1 FROM workspace WHERE id = ${workspaceId} FOR NO KEY UPDATE`;
    if (locked.length === 0) return { applied: false, reason: "unknown workspace" };
    if (await tx.paddleEvent.findUnique({ where: { id: event.event_id } })) return { applied: false, reason: "duplicate" };
    await tx.paddleEvent.create({ data: { id: event.event_id, type: event.event_type } });

    const current = await tx.subscription.findUnique({ where: { workspaceId } });
    const refusal = current ? reasonToSkip(current, event) : null;
    if (refusal) return { applied: false, reason: refusal };

    const data = subscriptionData(event, current?.paddleSubscriptionId === sub.id ? current.priceId : "");
    // One subscription per workspace: a new one (after a cancellation) replaces the old row.
    await tx.subscription.upsert({ where: { workspaceId }, create: { workspaceId, ...data }, update: data });
    await tx.workspace.update({ where: { id: workspaceId }, data: { plan: data.plan } });
    return { applied: true, workspaceId, plan: data.plan };
  });
}

/** Paddle retries for days and does not keep the order, so an event can be older than what is stored. */
function reasonToSkip(current: Subscription, { data: sub, occurred_at }: SubscriptionEvent): string | null {
  const older = occurred_at < current.lastEventAt;
  if (current.paddleSubscriptionId === sub.id) return older ? "stale" : null;
  // Another subscription may only take over by granting Pro: the end of a replaced one changes nothing.
  if (planFor(STATUS[sub.status]) !== "PRO") return "replaced subscription";
  if (sub.created_at > current.paddleCreatedAt) return null;
  // An earlier one counts again only if the current one has ended since.
  return current.plan === "PRO" || older ? "replaced subscription" : null;
}

function subscriptionData(event: SubscriptionEvent, previousPriceId: string) {
  const sub = event.data;
  const price = sub.items[0]?.price;
  const status = STATUS[sub.status];
  const interval: BillingInterval = price?.billing_cycle?.interval === "year" ? "YEAR" : "MONTH";
  return {
    paddleSubscriptionId: sub.id,
    paddleCustomerId: sub.customer_id,
    priceId: price?.id ?? previousPriceId,
    plan: planFor(status),
    interval,
    status,
    currentPeriodEnd: sub.current_billing_period?.ends_at ?? sub.scheduled_change?.effective_at ?? sub.next_billed_at ?? sub.canceled_at ?? event.occurred_at,
    cancelAtPeriodEnd: sub.scheduled_change?.action === "cancel",
    lastEventAt: event.occurred_at,
    paddleCreatedAt: sub.created_at,
  };
}
